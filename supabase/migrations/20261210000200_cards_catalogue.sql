create table public.cards (
  id text primary key,
  name text not null,
  image_url text not null,
  description text not null
);

alter table public.cards enable row level security;

create policy "Anyone can read cards"
  on public.cards for select to anon, authenticated
  using (true);

grant select on public.cards to anon, authenticated;
revoke insert, update, delete on public.cards from anon, authenticated;