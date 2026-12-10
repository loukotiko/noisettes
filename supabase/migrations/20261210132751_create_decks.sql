create schema if not exists app_private;
revoke all on schema app_private from public, anon, authenticated;
grant usage on schema app_private to authenticated;

create table public.decks (
	id uuid primary key default gen_random_uuid(),
	owner_id uuid not null references auth.users (id) on delete cascade,
	name text not null check (char_length(btrim(name)) between 1 and 40),
	created_at timestamptz not null default now()
);

create table public.deck_cards (
	deck_id uuid not null references public.decks (id) on delete cascade,
	card_id text not null references public.cards (id),
	position smallint not null check (position between 1 and 10),
	primary key (deck_id, card_id),
	unique (deck_id, position)
);

alter table public.match_players
	add column deck_id uuid references public.decks (id);
alter table public.match_players
	add column deck_name text;

create index decks_owner_created_at_idx on public.decks (owner_id, created_at desc);
create index deck_cards_card_id_idx on public.deck_cards (card_id);
create index match_players_deck_id_idx on public.match_players (deck_id);

alter table public.decks enable row level security;
alter table public.deck_cards enable row level security;

create policy "Users can read their decks"
	on public.decks for select to authenticated
	using (owner_id = (select auth.uid()));

create policy "Users can read cards in their decks"
	on public.deck_cards for select to authenticated
	using (
		exists (
			select 1
			from public.decks
			where id = deck_id and owner_id = (select auth.uid())
		)
	);

revoke all on public.decks, public.deck_cards from anon, authenticated;
grant select on public.decks, public.deck_cards to authenticated;

create or replace function app_private.save_deck(p_name text, p_card_ids text[])
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
	current_user_id uuid := (select auth.uid());
	new_deck_id uuid;
begin
	if current_user_id is null then
		raise exception 'Authentication required';
	end if;

	if p_name is null or char_length(btrim(p_name)) not between 1 and 40 then
		raise exception 'Deck name must contain between 1 and 40 characters';
	end if;

	if p_card_ids is null or cardinality(p_card_ids) <> 10 then
		raise exception 'A deck must contain exactly 10 cards';
	end if;

	if (
		select count(distinct selected.card_id)
		from unnest(p_card_ids) as selected(card_id)
	) <> 10 then
		raise exception 'A deck must contain 10 distinct cards';
	end if;

	if exists (
		select 1
		from unnest(p_card_ids) as selected(card_id)
		where not exists (
			select 1 from public.cards where id = selected.card_id
		)
	) then
		raise exception 'A deck can only contain cards from the catalogue';
	end if;

	insert into public.decks (owner_id, name)
	values (current_user_id, btrim(p_name))
	returning id into new_deck_id;

	insert into public.deck_cards (deck_id, card_id, position)
	select new_deck_id, selected.card_id, selected.position::smallint
	from unnest(p_card_ids) with ordinality as selected(card_id, position);

	return new_deck_id;
end;
$$;

revoke all on function app_private.save_deck(text, text[]) from public, anon, authenticated;
grant execute on function app_private.save_deck(text, text[]) to authenticated;

create or replace function public.save_deck(p_name text, p_card_ids text[])
returns uuid
language sql
security invoker
set search_path = ''
as $$
	select app_private.save_deck(p_name, p_card_ids);
$$;

revoke all on function public.save_deck(text, text[]) from public, anon, authenticated;
grant execute on function public.save_deck(text, text[]) to authenticated;

create or replace function app_private.create_match(p_deck_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
	current_user_id uuid := (select auth.uid());
	selected_card_count integer;
	selected_deck_name text;
	new_match public.matches;
begin
	if current_user_id is null then
		raise exception 'Authentication required';
	end if;

	select name into selected_deck_name
	from public.decks
	where id = p_deck_id and owner_id = current_user_id;

	if not found then
		raise exception 'Deck introuvable';
	end if;

	select count(*) into selected_card_count
	from public.deck_cards
	where deck_id = p_deck_id;

	if selected_card_count <> 10 then
		raise exception 'Le deck doit contenir 10 cartes';
	end if;

	insert into public.matches (code, created_by, current_turn)
	values (
		upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
		current_user_id,
		current_user_id
	)
	returning * into new_match;

	insert into public.match_players (match_id, player_id, seat, deck_id, deck_name)
	values (new_match.id, current_user_id, 1, p_deck_id, selected_deck_name);

	return jsonb_build_object('match_id', new_match.id, 'code', new_match.code);
end;
$$;

revoke all on function app_private.create_match(uuid) from public, anon, authenticated;
grant execute on function app_private.create_match(uuid) to authenticated;

create or replace function public.create_match(p_deck_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
	select app_private.create_match(p_deck_id);
$$;

revoke all on function public.create_match(uuid) from public, anon, authenticated;
revoke all on function public.create_match() from public, anon, authenticated;
grant execute on function public.create_match(uuid) to authenticated;

create or replace function app_private.prepare_match_join(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
	current_user_id uuid := (select auth.uid());
	target_match public.matches;
begin
	if current_user_id is null then
		raise exception 'Authentication required';
	end if;

	select * into target_match
	from public.matches
	where code = upper(trim(p_code)) and status = 'waiting';

	if target_match.id is null then
		raise exception 'Table introuvable ou déjà commencée';
	end if;

	if target_match.created_by = current_user_id then
		raise exception 'Le créateur ne peut pas rejoindre sa propre table';
	end if;

	if (select count(*) from public.match_players where match_id = target_match.id) >= 2 then
		raise exception 'La partie est complète';
	end if;

	return target_match.id;
end;
$$;

create or replace function app_private.confirm_match_join(p_match_id uuid, p_deck_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
	current_user_id uuid := (select auth.uid());
	target_match public.matches;
	selected_card_count integer;
	selected_deck_name text;
begin
	if current_user_id is null then
		raise exception 'Authentication required';
	end if;

	select * into target_match
	from public.matches
	where id = p_match_id and status = 'waiting'
	for update;

	if target_match.id is null then
		raise exception 'Table introuvable ou déjà commencée';
	end if;

	if target_match.created_by = current_user_id then
		raise exception 'Le créateur ne peut pas rejoindre sa propre table';
	end if;

	if (select count(*) from public.match_players where match_id = target_match.id) >= 2 then
		raise exception 'La partie est complète';
	end if;

	select name into selected_deck_name
	from public.decks
	where id = p_deck_id and owner_id = current_user_id;

	if not found then
		raise exception 'Deck introuvable';
	end if;

	select count(*) into selected_card_count
	from public.deck_cards
	where deck_id = p_deck_id;

	if selected_card_count <> 10 then
		raise exception 'Le deck doit contenir 10 cartes';
	end if;

	insert into public.match_players (match_id, player_id, seat, deck_id, deck_name)
	values (target_match.id, current_user_id, 2, p_deck_id, selected_deck_name);

	update public.matches
	set status = 'in_progress', updated_at = now()
	where id = target_match.id;

	return target_match.id;
end;
$$;

revoke all on function app_private.prepare_match_join(text) from public, anon, authenticated;
revoke all on function app_private.confirm_match_join(uuid, uuid) from public, anon, authenticated;
grant execute on function app_private.prepare_match_join(text) to authenticated;
grant execute on function app_private.confirm_match_join(uuid, uuid) to authenticated;

create or replace function public.prepare_match_join(p_code text)
returns uuid
language sql
security invoker
set search_path = ''
as $$
	select app_private.prepare_match_join(p_code);
$$;

create or replace function public.confirm_match_join(p_match_id uuid, p_deck_id uuid)
returns uuid
language sql
security invoker
set search_path = ''
as $$
	select app_private.confirm_match_join(p_match_id, p_deck_id);
$$;

revoke all on function public.prepare_match_join(text) from public, anon, authenticated;
revoke all on function public.confirm_match_join(uuid, uuid) from public, anon, authenticated;
revoke all on function public.join_match(text) from public, anon, authenticated;
grant execute on function public.prepare_match_join(text) to authenticated;
grant execute on function public.confirm_match_join(uuid, uuid) to authenticated;
