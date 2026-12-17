-- Fivefold shared leaderboard. Run in Supabase: SQL Editor -> New query -> paste -> Run.
-- Safe to run again after updates. Also turn on:
--   Authentication -> Sign In / Providers -> "Allow anonymous sign-ins".

-- Public: what everyone sees on the leaderboard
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

-- Hidden: only admins can read these
create table if not exists public.private_profiles (
  id uuid primary key default auth.uid() references public.players(id) on delete cascade,
  real_name text check (char_length(real_name) <= 60),
  referred_by text check (char_length(referred_by) <= 60),   -- what they typed
  referrer_id uuid references public.players(id) on delete set null, -- from a share link
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Admins: add yourself with the line at the bottom of this file
create table if not exists public.admins (
  id uuid primary key references auth.users on delete cascade
);
create or replace function public.is_admin() returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.admins where id = auth.uid()) $$;
create or replace function public.is_admin_id(uid uuid) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.admins where id = uid) $$;

alter table public.players enable row level security;
alter table public.results enable row level security;
alter table public.private_profiles enable row level security;
alter table public.admins enable row level security;

drop policy if exists "players are public" on public.players;
drop policy if exists "create own player" on public.players;
drop policy if exists "update own player" on public.players;
drop policy if exists "admin edits players" on public.players;
drop policy if exists "admin removes players" on public.players;
drop policy if exists "results are public" on public.results;
drop policy if exists "add own result" on public.results;
drop policy if exists "admin removes results" on public.results;
drop policy if exists "write own private" on public.private_profiles;
drop policy if exists "update own private" on public.private_profiles;
drop policy if exists "admin reads private" on public.private_profiles;
drop policy if exists "admin edits private" on public.private_profiles;
drop policy if exists "see own admin row" on public.admins;
drop policy if exists "admins see admins" on public.admins;

create policy "players are public"    on public.players for select using (true);
create policy "create own player"     on public.players for insert to authenticated with check (id = auth.uid());
create policy "update own player"     on public.players for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "admin edits players"   on public.players for update to authenticated using (public.is_admin());
-- admins can remove players, but never an admin (so you can't remove yourself)
create policy "admin removes players" on public.players for delete to authenticated using (public.is_admin() and not public.is_admin_id(id));

create policy "results are public"    on public.results for select using (true);
create policy "add own result"        on public.results for insert to authenticated with check (player_id = auth.uid());
create policy "admin removes results" on public.results for delete to authenticated using (public.is_admin());

-- players can write their own hidden details but never read anyone's (upserts need no read access)
create policy "write own private"     on public.private_profiles for insert to authenticated with check (id = auth.uid());
create policy "update own private"    on public.private_profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "admin reads private"   on public.private_profiles for select to authenticated using (public.is_admin());
create policy "admin edits private"   on public.private_profiles for update to authenticated using (public.is_admin());

create policy "see own admin row"     on public.admins for select to authenticated using (id = auth.uid());
create policy "admins see admins"     on public.admins for select to authenticated using (public.is_admin());

-- ── Make yourself admin ───────────────────────────────────────────────
-- Open Fivefold on your phone, pick your player name, then run this
-- with your player name in place of 'Your Player Name':
--
-- insert into public.admins (id) select id from public.players where lower(name) = lower('Your Player Name') on conflict do nothing;
