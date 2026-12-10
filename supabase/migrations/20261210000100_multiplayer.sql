create table public.matches (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-F0-9]{6}$'),
  status text not null default 'waiting' check (status in ('waiting', 'in_progress', 'finished')),
  created_by uuid not null references auth.users (id) on delete cascade,
  current_turn uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.match_players (
  match_id uuid not null references public.matches (id) on delete cascade,
  player_id uuid not null references auth.users (id) on delete cascade,
  seat smallint not null check (seat in (1, 2)),
  joined_at timestamptz not null default now(),
  primary key (match_id, player_id),
  unique (match_id, seat)
);

create table public.match_moves (
  match_id uuid not null references public.matches (id) on delete cascade,
  sequence integer not null check (sequence > 0),
  player_id uuid not null references auth.users (id) on delete cascade,
  payload jsonb not null check (octet_length(payload::text) <= 4000),
  created_at timestamptz not null default now(),
  primary key (match_id, sequence)
);

create index match_players_player_id_idx on public.match_players (player_id);
create index match_moves_player_id_idx on public.match_moves (player_id);

alter table public.matches enable row level security;
alter table public.match_players enable row level security;
alter table public.match_moves enable row level security;

create or replace function public.is_match_player(target_match_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.match_players
    where match_id = target_match_id and player_id = (select auth.uid())
  );
$$;

revoke all on function public.is_match_player(uuid) from public;
grant execute on function public.is_match_player(uuid) to authenticated;

create policy "Players can read their matches"
  on public.matches for select to authenticated
  using (public.is_match_player(id));

create policy "Players can read their match roster"
  on public.match_players for select to authenticated
  using (public.is_match_player(match_id));

create policy "Players can read moves in their matches"
  on public.match_moves for select to authenticated
  using (public.is_match_player(match_id));

revoke all on public.matches, public.match_players, public.match_moves from anon, authenticated;
grant select on public.matches, public.match_players, public.match_moves to authenticated;

create or replace function public.create_match()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_match public.matches;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  insert into public.matches (code, created_by, current_turn)
  values (
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
    auth.uid(),
    auth.uid()
  )
  returning * into new_match;

  insert into public.match_players (match_id, player_id, seat)
  values (new_match.id, auth.uid(), 1);

  return jsonb_build_object('match_id', new_match.id, 'code', new_match.code);
end;
$$;

create or replace function public.join_match(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_match public.matches;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into target_match
  from public.matches
  where code = upper(trim(p_code)) and status = 'waiting'
  for update;

  if target_match.id is null then
    raise exception 'Table introuvable ou déjà commencée';
  end if;

  if target_match.created_by = auth.uid() then
    raise exception 'Le créateur ne peut pas rejoindre sa propre table';
  end if;

  insert into public.match_players (match_id, player_id, seat)
  values (target_match.id, auth.uid(), 2);

  update public.matches
  set status = 'in_progress', updated_at = now()
  where id = target_match.id;

  return target_match.id;
end;
$$;

create or replace function public.play_move(p_match_id uuid, p_payload jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  next_sequence integer;
  next_player uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  perform 1
  from public.matches
  where id = p_match_id and status = 'in_progress' and current_turn = auth.uid()
  for update;

  if not found or not public.is_match_player(p_match_id) then
    raise exception 'Partie introuvable ou ce n’est pas ton tour';
  end if;

  select player_id into next_player
  from public.match_players
  where match_id = p_match_id and player_id <> auth.uid();

  if next_player is null then
    raise exception 'Il faut deux joueurs pour jouer';
  end if;

  select coalesce(max(sequence), 0) + 1 into next_sequence
  from public.match_moves
  where match_id = p_match_id;

  insert into public.match_moves (match_id, sequence, player_id, payload)
  values (p_match_id, next_sequence, auth.uid(), p_payload);

  update public.matches
  set current_turn = next_player, updated_at = now()
  where id = p_match_id;

  return next_sequence;
end;
$$;

revoke all on function public.create_match() from public;
revoke all on function public.join_match(text) from public;
revoke all on function public.play_move(uuid, jsonb) from public;
grant execute on function public.create_match() to authenticated;
grant execute on function public.join_match(text) to authenticated;
grant execute on function public.play_move(uuid, jsonb) to authenticated;

alter publication supabase_realtime add table public.matches;
alter publication supabase_realtime add table public.match_moves;