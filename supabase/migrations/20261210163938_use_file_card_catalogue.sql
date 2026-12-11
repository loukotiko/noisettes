-- Card definitions and artwork now live in src/game/cards/ and public/cards/.
-- Keep deck instances as IDs without requiring a duplicated cards table row.
alter table public.deck_cards
  drop constraint if exists deck_cards_card_id_fkey;

delete from public.cards
where id ~ '^rune-(00[1-9]|0[1-4][0-9]|050)$';

alter table public.cards
  drop column if exists base_power,
  drop column if exists effects;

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
    where selected.card_id !~ '^[a-z][a-z0-9-]{0,62}$'
  ) then
    raise exception 'A deck contains an invalid card identifier';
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

comment on function app_private.save_deck(text, text[])
  is 'Persists deck metadata and card IDs only; card definitions and artwork are read from application files.';
