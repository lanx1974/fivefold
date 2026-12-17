-- Fivefold shared leaderboard. Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Also turn on: Authentication -> Sign In / Providers -> "Allow anonymous sign-ins".

create table if not exists public.players (
  id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 3 and 30),
  avatar text check (avatar is null or (avatar like 'data:image/%' and length(avatar) < 200000)),
  created_at timestamptz not null default now()
);
create unique index if not exists players_name_unique on public.players (lower(name));

create table if not exists public.results (
  day int not null,
  player_id uuid not null references public.players(id) on delete cascade,
  guesses int not null check (guesses between 1 and 6),
  won boolean not null,
  ms bigint check (ms is null or ms >= 0),
  created_at timestamptz not null default now(),
  primary key (day, player_id)
);

alter table public.players enable row level security;
alter table public.results enable row level security;

-- anyone can read the board; each player can only write their own row and their own results
create policy "players are public"   on public.players for select using (true);
create policy "create own player"    on public.players for insert to authenticated with check (id = auth.uid());
create policy "update own player"    on public.players for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "results are public"   on public.results for select using (true);
create policy "add own result"       on public.results for insert to authenticated with check (player_id = auth.uid());
