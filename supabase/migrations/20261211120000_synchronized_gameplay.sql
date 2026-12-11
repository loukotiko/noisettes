create table app_private.match_game_states (
  match_id uuid primary key references public.matches (id) on delete cascade,
  state jsonb not null check (
    jsonb_typeof(state) = 'object'
    and octet_length(state::text) <= 262144
  ),
  updated_at timestamptz not null default now()
);

alter table app_private.match_game_states enable row level security;
revoke all on app_private.match_game_states from public, anon, authenticated;
grant usage on schema app_private to service_role;
grant usage on schema public to service_role;
grant select, insert, update on app_private.match_game_states to service_role;
grant select on public.matches, public.match_players to service_role;
grant update on public.matches to service_role;
grant select, insert on public.match_moves to service_role;
grant select on public.deck_cards to service_role;

create or replace function public.read_match_game_state(p_match_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select state
  from app_private.match_game_states
  where match_id = p_match_id;
$$;

create or replace function public.commit_match_game_state(
  p_match_id uuid,
  p_expected_state jsonb,
  p_next_state jsonb,
  p_player_id uuid default null,
  p_move_payload jsonb default null
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  target_match public.matches;
  stored_state jsonb;
  next_active_player uuid;
  next_status text;
  next_sequence integer;
begin
  if p_next_state is null or jsonb_typeof(p_next_state) <> 'object' then
    raise exception 'État de partie invalide';
  end if;

  next_status := p_next_state ->> 'status';
  if next_status not in ('playing', 'finished') then
    raise exception 'Statut de partie invalide';
  end if;

  next_active_player := nullif(p_next_state ->> 'activePlayerId', '')::uuid;
  if next_status = 'playing' and next_active_player is null then
    raise exception 'Joueur actif manquant';
  end if;

  select * into target_match
  from public.matches
  where id = p_match_id
  for update;

  if not found or target_match.status not in ('in_progress', 'finished') then
    raise exception 'Partie introuvable ou non commencée';
  end if;

  if not exists (
    select 1 from public.match_players
    where match_id = p_match_id and player_id = next_active_player
  ) and next_active_player is not null then
    raise exception 'Le joueur actif ne participe pas à cette partie';
  end if;

  if p_expected_state is null then
    if p_player_id is not null or p_move_payload is not null or target_match.status <> 'in_progress' then
      raise exception 'Initialisation de partie invalide';
    end if;

    insert into app_private.match_game_states (match_id, state)
    values (p_match_id, p_next_state);
  else
    select state into stored_state
    from app_private.match_game_states
    where match_id = p_match_id
    for update;

    if not found or stored_state is distinct from p_expected_state then
      raise exception 'La partie a changé, recharge son état';
    end if;

    if p_player_id is null
      or target_match.current_turn is distinct from p_player_id
      or not exists (
        select 1 from public.match_players
        where match_id = p_match_id and player_id = p_player_id
      ) then
      raise exception 'Ce joueur ne peut pas valider le coup';
    end if;

    if p_move_payload is null
      or jsonb_typeof(p_move_payload) <> 'object'
      or jsonb_typeof(p_move_payload -> 'instanceId') <> 'string'
      or coalesce(p_move_payload ->> 'position', '') !~ '^(0|[1-9][0-9]*)$'
      or (p_move_payload ->> 'position')::integer not between 0 and 24 then
      raise exception 'Coup invalide';
    end if;

    select coalesce(max(sequence), 0) + 1 into next_sequence
    from public.match_moves
    where match_id = p_match_id;

    insert into public.match_moves (match_id, sequence, player_id, payload)
    values (p_match_id, next_sequence, p_player_id, p_move_payload);

    update app_private.match_game_states
    set state = p_next_state, updated_at = now()
    where match_id = p_match_id;
  end if;

  update public.matches
  set current_turn = case when next_status = 'playing' then next_active_player else null end,
      status = case when next_status = 'finished' then 'finished' else 'in_progress' end,
      updated_at = now()
  where id = p_match_id;

  return true;
end;
$$;

revoke all on function public.read_match_game_state(uuid) from public, anon, authenticated;
revoke all on function public.commit_match_game_state(uuid, jsonb, jsonb, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.read_match_game_state(uuid) to service_role;
grant execute on function public.commit_match_game_state(uuid, jsonb, jsonb, uuid, jsonb) to service_role;

revoke execute on function public.play_move(uuid, jsonb) from public, anon, authenticated;
