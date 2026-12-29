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

-- One row per player, per game, per day. "guesses" is the game's score: Fivefold's guesses, another game's mistakes or moves.
create table if not exists public.results (
  game text not null default 'fivefold',
  day int not null,
  player_id uuid not null references public.players(id) on delete cascade,
  guesses int not null,
  won boolean not null,
  ms bigint check (ms is null or ms >= 0),
  created_at timestamptz not null default now(),
  primary key (game, day, player_id)
);
-- Before the suite, results were Fivefold's alone, one per player per day. Existing rows become Fivefold's.
alter table public.results add column if not exists game text not null default 'fivefold';
do $$ begin
  if (select pg_get_constraintdef(oid) from pg_constraint where conname = 'results_pkey' and conrelid = 'public.results'::regclass) <> 'PRIMARY KEY (game, day, player_id)' then
    alter table public.results drop constraint results_pkey, add constraint results_pkey primary key (game, day, player_id);
  end if;
end $$;
create index if not exists results_player on public.results (player_id);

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
-- Admin checks live in a schema the web API doesn't expose, so nobody can call them directly.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;
create or replace function private.is_admin() returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.admins where id = auth.uid()) $$;
create or replace function private.is_admin_id(uid uuid) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.admins where id = uid) $$;
revoke all on function private.is_admin(), private.is_admin_id(uuid) from public, anon;
grant execute on function private.is_admin(), private.is_admin_id(uuid) to authenticated;

-- Even someone bypassing the app can only store what the app itself would:
-- names are Adjective Animal, pictures are small PNG/JPEG/WebP/GIF, results belong to a game in the suite,
-- and a Fivefold result has one to six guesses, all six if it was lost.
alter table public.players drop constraint if exists players_name_format,
  add constraint players_name_format check (name ~ '^[A-Z][a-z]+ [A-Z][a-z]+$');
alter table public.players drop constraint if exists players_avatar_format,
  add constraint players_avatar_format check (avatar is null or avatar ~ '^data:image/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$');
alter table public.results drop constraint if exists results_game_check,
  add constraint results_game_check check (game in ('fivefold', 'groups', 'search', 'logic', 'path'));
alter table public.results drop constraint if exists results_guesses_check,
  add constraint results_guesses_check check (guesses between 0 and 10000 and (game <> 'fivefold' or guesses between 1 and 6));
alter table public.results drop constraint if exists results_lost_six,
  add constraint results_lost_six check (game <> 'fivefold' or won or guesses = 6);

-- Column by column: players can write only these fields (not ids of others, not join dates).
revoke insert, update on public.players, public.results, public.private_profiles from anon, authenticated;
revoke all on public.admins from anon, authenticated;
grant select on public.admins to authenticated;
grant insert (id, name, avatar), update (id, name, avatar) on public.players to authenticated;
grant insert (game, day, player_id, guesses, won, ms) on public.results to authenticated;
grant insert (id, real_name, referred_by, referrer_id), update (id, real_name, referred_by, referrer_id) on public.private_profiles to authenticated;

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
drop policy if exists "see own private" on public.private_profiles;
drop policy if exists "admin edits private" on public.private_profiles;
drop policy if exists "see own admin row" on public.admins;
drop policy if exists "admins see admins" on public.admins;

create policy "players are public"    on public.players for select using (true);
create policy "create own player"     on public.players for insert to authenticated with check (id = auth.uid());
create policy "update own player"     on public.players for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- admins can remove players, but never an admin (so you can't remove yourself)
create policy "admin removes players" on public.players for delete to authenticated using (private.is_admin() and not private.is_admin_id(id));

create policy "results are public"    on public.results for select using (true);
-- only for today (a day either side, for time zones): no filling in past or future boards
create policy "add own result"        on public.results for insert to authenticated with check (player_id = auth.uid()
  and day between (current_date - date '2026-01-01') - 1 and (current_date - date '2026-01-01') + 1);
create policy "admin removes results" on public.results for delete to authenticated using (private.is_admin());

-- players can write their own hidden details but never read anyone's (upserts need no read access)
create policy "write own private"     on public.private_profiles for insert to authenticated with check (id = auth.uid());
create policy "update own private"    on public.private_profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "see own private"       on public.private_profiles for select to authenticated using (id = auth.uid());
create policy "admin reads private"   on public.private_profiles for select to authenticated using (private.is_admin());

create policy "see own admin row"     on public.admins for select to authenticated using (id = auth.uid());
create policy "admins see admins"     on public.admins for select to authenticated using (private.is_admin());

-- the old, publicly callable versions of the admin checks
drop function if exists public.is_admin();
drop function if exists public.is_admin_id(uuid);

-- ── Getting your name back after deleting the app ────────────────────
-- Moving a player to a new sign-in carries their results and private details along.
alter table public.results drop constraint if exists results_player_id_fkey,
  add constraint results_player_id_fkey foreign key (player_id) references public.players(id) on delete cascade on update cascade;
alter table public.private_profiles drop constraint if exists private_profiles_id_fkey,
  add constraint private_profiles_id_fkey foreign key (id) references public.players(id) on delete cascade on update cascade;
alter table public.private_profiles drop constraint if exists private_profiles_referrer_id_fkey,
  add constraint private_profiles_referrer_id_fkey foreign key (referrer_id) references public.players(id) on delete set null on update cascade;

create extension if not exists pgcrypto with schema extensions;
-- Five recovery words per player, stored only as a slow one-way hash. No policies: nobody can read it.
create table if not exists public.recovery (
  id uuid primary key references public.players(id) on delete cascade on update cascade,
  hash text not null,
  fails int not null default 0,
  locked_until timestamptz
);
alter table public.recovery enable row level security;
revoke all on public.recovery from anon, authenticated;

create or replace function public.set_recovery(code text) returns void
  language plpgsql security definer set search_path = public, extensions as $$
begin
  if auth.uid() is null or not exists (select 1 from players where id = auth.uid()) then raise exception 'no player'; end if;
  if char_length(code) < 20 then raise exception 'code too short'; end if;
  insert into recovery (id, hash) values (auth.uid(), crypt(lower(code), gen_salt('bf', 8)))
  on conflict (id) do update set hash = excluded.hash, fails = 0, locked_until = null;
end $$;
revoke all on function public.set_recovery(text) from public, anon;
grant execute on function public.set_recovery(text) to authenticated;

-- internal: give old_id's player, results, private details and admin rights to new_id
create or replace function public._move_player(old_id uuid, new_id uuid) returns void
  language plpgsql security definer set search_path = public as $$
begin
  if old_id is null or new_id is null or old_id = new_id then return; end if;
  delete from players where id = new_id;            -- the stand-in name made on the new install
  update players set id = new_id where id = old_id; -- results and private details follow
  update admins set id = new_id where id = old_id;
end $$;
revoke all on function public._move_player(uuid, uuid) from public, anon, authenticated;

-- self-service: player name + recovery words. 5 wrong tries locks that name for 15 minutes.
create or replace function public.restore_player(p_name text, p_code text) returns json
  language plpgsql security definer set search_path = public, extensions as $$
declare pid uuid; r public.recovery%rowtype; me uuid := auth.uid();
begin
  if me is null then return json_build_object('ok', false, 'why', 'auth'); end if;
  select id into pid from players where lower(name) = lower(trim(p_name));
  if pid is null then return json_build_object('ok', false, 'why', 'name'); end if;
  if pid = me then return json_build_object('ok', false, 'why', 'same'); end if;
  select * into r from recovery where id = pid;
  if r.id is null then return json_build_object('ok', false, 'why', 'nocode'); end if;
  if r.locked_until > now() then return json_build_object('ok', false, 'why', 'locked'); end if;
  if r.hash <> crypt(lower(trim(p_code)), r.hash) then
    update recovery set fails = fails + 1,
      locked_until = case when fails + 1 >= 5 then now() + interval '15 minutes' end where id = pid;
    return json_build_object('ok', false, 'why', 'code');
  end if;
  update recovery set fails = 0, locked_until = null where id = pid;
  perform _move_player(pid, me);
  return json_build_object('ok', true,
    'name', (select name from players where id = me),
    'avatar', (select avatar from players where id = me),
    'real_name', (select real_name from private_profiles where id = me));
end $$;
revoke all on function public.restore_player(text, text) from public, anon;
grant execute on function public.restore_player(text, text) to authenticated;

-- for the organiser, in this SQL Editor only: someone lost the app and has no recovery words.
-- Ask them to open Fivefold, pick any name, and tell you it. Then run:
--   select public.move_player('Their Old Name', 'The New Name');
-- and ask them to close and reopen Fivefold.
create or replace function public.move_player(old_name text, new_name text) returns text
  language plpgsql security definer set search_path = public as $$
declare o uuid; n uuid;
begin
  select id into o from players where lower(name) = lower(trim(old_name));
  select id into n from players where lower(name) = lower(trim(new_name));
  if o is null then return 'No player called ' || old_name; end if;
  if n is null then return 'No player called ' || new_name; end if;
  perform _move_player(o, n);
  return old_name || ' now lives on the phone that had ' || new_name || '. Close and reopen Fivefold there.';
end $$;
revoke all on function public.move_player(text, text) from public, anon, authenticated;

-- ── Groups and tasks ─────────────────────────────────────────────────
-- The admin makes groups (say, "Family" or "Flatmates") and chooses which players belong. Only members see a group, its
-- tasks and its scores; everyone else, even someone calling the database directly, sees nothing.
-- Members log chores (honour system); the first to do a task each day gets its points.
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 40),
  created_at timestamptz not null default now()
);
-- what a group calls its list: Tasks (the default), Chores, Jobs, Habits or Routines
alter table public.groups add column if not exists word text not null default 'tasks';
alter table public.groups drop constraint if exists groups_word_check,
  add constraint groups_word_check check (word in ('tasks', 'chores', 'jobs', 'habits', 'routines'));
create table if not exists public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade on update cascade,
  primary key (group_id, player_id)
);
create index if not exists group_members_player on public.group_members (player_id);
-- what someone is called in this group ("Dad" in Dog care); set by them or the admin
alter table public.group_members add column if not exists nickname text check (nickname is null or char_length(trim(nickname)) between 1 and 24);
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  points int not null check (points between 1 and 1000),
  every text not null default 'day',   -- always 'day': weekly tasks were retired in v86 (tasks_every below)
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists tasks_group on public.tasks (group_id);
-- every task is daily, on the days it's set for (weekly ones were retired in v86; none were in use)
alter table public.tasks drop constraint if exists tasks_every_check;
alter table public.tasks drop constraint if exists tasks_every;
alter table public.tasks add constraint tasks_every check (every = 'day');
-- the order the chores show in; the admin drags them into place
alter table public.tasks add column if not exists sort int not null default 0;
-- a removed chore is only hidden, never deleted, so the points people earned from it stay in the scores
alter table public.tasks add column if not exists removed_at timestamptz;
-- a chore can belong to one person every day: only they can log it
alter table public.tasks add column if not exists assigned_to uuid references public.players(id) on delete set null on update cascade;
-- standing instructions shown on the chore's page every day ("1 scoop of food with warm water"); notes are per day
alter table public.tasks add column if not exists instructions text check (char_length(instructions) <= 1000);
-- an optional time window (UK time), e.g. 07:00 to 09:00; one that ends before it starts runs past midnight.
-- Outside it a chore can still be marked done, but it scores no points. Weekly chores use it on each day.
alter table public.tasks add column if not exists opens time;
alter table public.tasks add column if not exists closes time;
alter table public.tasks drop constraint if exists tasks_window;
alter table public.tasks add constraint tasks_window check ((opens is null) = (closes is null) and (opens is null or opens <> closes));
-- web links shown on the chore's page: up to 5, each {"label": "...", "url": "https://..."}
create or replace function private.links_ok(l jsonb) returns boolean language sql immutable as $$
  select jsonb_typeof(l) = 'array' and jsonb_array_length(l) <= 5 and not exists (
    select 1 from jsonb_array_elements(l) e
    where jsonb_typeof(e) <> 'object' or (select count(*) from jsonb_object_keys(e) k where k not in ('label', 'url')) > 0
       or jsonb_typeof(e->'url') <> 'string' or e->>'url' !~ '^https?://[^[:space:]<>"]+$' or char_length(e->>'url') > 500
       or (e ? 'label' and (jsonb_typeof(e->'label') <> 'string' or char_length(e->>'label') > 60))) $$;
grant execute on function private.links_ok(jsonb) to authenticated;
alter table public.tasks add column if not exists links jsonb;
alter table public.tasks drop constraint if exists tasks_links;
alter table public.tasks add constraint tasks_links check (links is null or private.links_ok(links));
-- which days of the week it's on (UK time): one bit a day, Monday = 1, Tuesday = 2 … Sunday = 64; 127 is every day.
-- On its other days it can't be logged or claimed.
alter table public.tasks add column if not exists days smallint not null default 127;
alter table public.tasks drop constraint if exists tasks_days;
alter table public.tasks add constraint tasks_days check (days between 1 and 127);
-- one row per task per day: the first to log it gets it
create table if not exists public.task_done (
  task_id uuid not null references public.tasks(id) on delete cascade,
  period date not null,
  player_id uuid not null references public.players(id) on delete cascade on update cascade,
  points int not null,      -- the task's points when it was done, so changing them later keeps old scores
  done_at timestamptz not null default now(),
  primary key (task_id, period)
);
-- logged outside the chore's time window, so it scored no points
alter table public.task_done add column if not exists outside boolean not null default false;
create index if not exists task_done_player on public.task_done (player_id);
-- "I'll do it": someone claims today's chore in advance, or the admin hands it to someone.
-- While it's claimed, only that person can log it. Tomorrow it's open again (or back to whoever it's assigned to).
create table if not exists public.task_claims (
  task_id uuid not null references public.tasks(id) on delete cascade,
  period date not null,
  player_id uuid not null references public.players(id) on delete cascade on update cascade,
  claimed_by uuid references public.players(id) on delete set null on update cascade,
  claimed_at timestamptz not null default now(),
  primary key (task_id, period)
);
create index if not exists task_claims_player on public.task_claims (player_id);
-- notes on a chore once it's done ("the dog didn't eat straight away"), by any member of its group.
-- Undoing the chore takes its notes with it.
create table if not exists public.task_notes (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null,
  period date not null,
  player_id uuid not null references public.players(id) on delete cascade on update cascade,
  body text not null check (char_length(trim(body)) between 1 and 280),
  created_at timestamptz not null default now(),
  foreign key (task_id, period) references public.task_done (task_id, period) on delete cascade
);
create index if not exists task_notes_chore on public.task_notes (task_id, period);
create index if not exists task_notes_player on public.task_notes (player_id);

-- a personal group belongs to one player: only they're in it, only they see it, and they run it themselves
alter table public.groups add column if not exists owner uuid references public.players(id) on delete cascade on update cascade;
create index if not exists groups_owner on public.groups (owner);
-- points on or off: a group that doesn't keep score shows none (personal groups start with them off)
alter table public.groups add column if not exists points boolean not null default true;
-- a member's suggestion for a shared group: it stays switched off until the admin approves it
alter table public.tasks add column if not exists suggested_by uuid references public.players(id) on delete set null on update cascade;
create or replace function private.shared(g uuid) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.groups where id = g and owner is null) $$;
create or replace function private.own_group(g uuid) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.groups where id = g and owner = auth.uid()) $$;
-- at most 5 suggestions waiting per member per group
create or replace function private.suggest_ok(g uuid) returns boolean
  language sql stable security definer set search_path = public
  as $$ select (select count(*) from public.tasks where group_id = g and suggested_by = auth.uid() and not active and removed_at is null) < 5 $$;
revoke all on function private.shared(uuid), private.own_group(uuid), private.suggest_ok(uuid) from public, anon;
grant execute on function private.shared(uuid), private.own_group(uuid), private.suggest_ok(uuid) to authenticated;
create or replace function private.in_group(g uuid) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.group_members where group_id = g and player_id = auth.uid()) $$;
create or replace function private.task_group(t uuid) returns uuid
  language sql stable security definer set search_path = public
  as $$ select group_id from public.tasks where id = t $$;
-- today, in UK time
create or replace function private.task_period(t uuid) returns date
  language sql stable security definer set search_path = public
  as $$ select (now() at time zone 'Europe/London')::date from public.tasks where id = t $$;
-- v108 away mode: the UK days someone is away (a holiday, a sleepover). While they're away, a turn that would be theirs
-- is open to anyone, they get no reminders or puzzle nudge, and their chains and streaks don't break. Who can see it:
-- below, with circles.
create table if not exists public.away (
  player_id uuid primary key references public.players(id) on delete cascade on update cascade,
  starts date not null,
  ends date not null,
  check (ends >= starts and ends <= starts + 92)
);
create or replace function private.away_on(p uuid, d date) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.away where player_id = p and d between starts and ends) $$;
revoke all on function private.away_on(uuid, date) from public, anon;
grant execute on function private.away_on(uuid, date) to authenticated;
-- whose turn it is: today's claim, else the person it's assigned to, as long as they're still in the group
-- (v108: and not away that day: then it's anyone's)
create or replace function private.task_owner(t uuid, p date) returns uuid
  language sql stable security definer set search_path = public
  as $$ select o from (select coalesce((select player_id from public.task_claims where task_id = t and period = p),
                                        (select assigned_to from public.tasks where id = t)) o) x
        where exists (select 1 from public.group_members m join public.tasks k on k.group_id = m.group_id where k.id = t and m.player_id = x.o)
          and not private.away_on(x.o, p) $$;
create or replace function private.is_member(t uuid, p uuid) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.group_members m join public.tasks k on k.group_id = m.group_id where k.id = t and m.player_id = p) $$;
-- is today (UK time) one of the task's days?
create or replace function private.task_today(t uuid) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.tasks where id = t
           and (days >> (extract(isodow from now() at time zone 'Europe/London')::int - 1)) & 1 = 1) $$;
revoke all on function private.task_today(uuid) from public, anon;
grant execute on function private.task_today(uuid) to authenticated;
create or replace function private.task_open(t uuid) returns boolean   -- live, on today, and not yet done today
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.tasks where id = t and active and removed_at is null) and private.task_today(t)
           and not exists (select 1 from public.task_done where task_id = t and period = private.task_period(t)) $$;
revoke all on function private.task_owner(uuid, date), private.is_member(uuid, uuid), private.task_open(uuid) from public, anon;
grant execute on function private.task_owner(uuid, date), private.is_member(uuid, uuid), private.task_open(uuid) to authenticated;
revoke all on function private.in_group(uuid), private.task_group(uuid), private.task_period(uuid) from public, anon;
grant execute on function private.in_group(uuid), private.task_group(uuid), private.task_period(uuid) to authenticated;

-- is this moment (UK time) inside the window? A window that ends before it starts runs past midnight.
create or replace function private.in_window(o time, c time, ts timestamptz) returns boolean language sql stable as $$
  select case when o < c then t >= o and t < c else t >= o or t < c end from (select (ts at time zone 'Europe/London')::time t) x $$;
-- running late: a task's window moved later for today only (see run_late below), in minutes; 0 if not moved
create table if not exists public.task_shift (
  task_id uuid not null references public.tasks(id) on delete cascade,
  day date not null,
  minutes int not null check (minutes between 1 and 1439),
  player_id uuid not null references public.players(id) on delete cascade on update cascade,
  made_at timestamptz not null default now(),
  primary key (task_id, day)
);
create or replace function private.shift_min(t uuid) returns int
  language sql stable security definer set search_path = public
  as $$ select coalesce((select minutes from public.task_shift where task_id = t and day = (now() at time zone 'Europe/London')::date), 0) $$;
revoke all on function private.shift_min(uuid) from public, anon;
grant execute on function private.shift_min(uuid) to authenticated;
-- a tick saved on the phone with no signal and sent later is marked, so its history says so
alter table public.task_done add column if not exists sent_late boolean not null default false;
-- the database, not the app, says who did it, when and for how many points
create or replace function private.task_done_fill() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  -- log_done (a tick saved offline and sent later) has already worked all this out for the moment it was ticked
  if coalesce(current_setting('ff.sync', true), '') = 'on' then return new; end if;
  new.player_id := auth.uid();
  new.period := private.task_period(new.task_id);
  select k.points, k.opens is not null and not private.in_window(k.opens + make_interval(mins => private.shift_min(k.id)), k.closes + make_interval(mins => private.shift_min(k.id)), now())
    into new.points, new.outside from public.tasks k where k.id = new.task_id and k.active;
  new.outside := coalesce(new.outside, false);
  if new.outside then new.points := 0; end if;   -- done, but outside its time: no points
  new.mini := coalesce(new.mini, false) and exists (select 1 from public.tasks k where k.id = new.task_id and k.mini is not null);
  if new.mini then new.points := 0; end if;      -- the two-minute version keeps the chain, not the score
  new.done_at := now();
  return new;
end $$;
drop trigger if exists task_done_fill on public.task_done;
create trigger task_done_fill before insert on public.task_done for each row execute function private.task_done_fill();
revoke all on function private.task_done_fill() from public, anon, authenticated;
create or replace function private.task_note_fill() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  new.player_id := auth.uid();
  new.created_at := now();
  return new;
end $$;
revoke all on function private.task_note_fill() from public, anon, authenticated;
drop trigger if exists task_note_fill on public.task_notes;
create trigger task_note_fill before insert on public.task_notes for each row execute function private.task_note_fill();
create or replace function private.task_claim_fill() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  if new.player_id is null or not private.is_admin() then new.player_id := auth.uid(); end if;   -- only the admin claims for someone else
  new.period := private.task_period(new.task_id);
  new.claimed_by := auth.uid();
  new.claimed_at := now();
  return new;
end $$;
revoke all on function private.task_claim_fill() from public, anon, authenticated;
drop trigger if exists task_claim_fill on public.task_claims;
create trigger task_claim_fill before insert on public.task_claims for each row execute function private.task_claim_fill();

revoke all on public.groups, public.group_members, public.tasks, public.task_done, public.task_notes, public.task_claims from anon, authenticated;
grant select, insert, update, delete on public.groups to authenticated;
grant select, insert, delete on public.group_members to authenticated;
grant select, insert, update on public.tasks to authenticated;   -- no delete: chores are removed by hiding them (removed_at)
grant select, delete on public.task_done to authenticated;
grant insert (task_id) on public.task_done to authenticated;
grant select, delete on public.task_notes to authenticated;
grant insert (task_id, period, body) on public.task_notes to authenticated;
grant select, delete on public.task_claims to authenticated;
grant insert (task_id, player_id) on public.task_claims to authenticated;

alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.tasks enable row level security;
alter table public.task_done enable row level security;
alter table public.task_notes enable row level security;
alter table public.task_claims enable row level security;

drop policy if exists "members see their groups" on public.groups;
drop policy if exists "admin manages groups" on public.groups;
drop policy if exists "members see fellow members" on public.group_members;
drop policy if exists "admin manages members" on public.group_members;
drop policy if exists "members see tasks" on public.tasks;
drop policy if exists "admin manages tasks" on public.tasks;
drop policy if exists "members see who did what" on public.task_done;
drop policy if exists "members log tasks" on public.task_done;
drop policy if exists "undo own task today" on public.task_done;
drop policy if exists "admin removes task logs" on public.task_done;
drop policy if exists "members read notes" on public.task_notes;
drop policy if exists "members write notes" on public.task_notes;
drop policy if exists "delete own notes" on public.task_notes;
drop policy if exists "members see claims" on public.task_claims;
drop policy if exists "claim a chore" on public.task_claims;
drop policy if exists "hand back a claim" on public.task_claims;

-- The admin sees and runs every shared group. A personal group (one with an owner) is its owner's alone: not even the admin sees it.
create policy "members see their groups"   on public.groups for select to authenticated using (private.in_group(id) or (owner is null and private.is_admin()));
create policy "admin manages groups"       on public.groups for all to authenticated using (owner is null and private.is_admin()) with check (owner is null and private.is_admin());
create policy "members see fellow members" on public.group_members for select to authenticated using (private.in_group(group_id) or (private.is_admin() and private.shared(group_id)));
create policy "admin manages members"      on public.group_members for all to authenticated using (private.is_admin() and private.shared(group_id)) with check (private.is_admin() and private.shared(group_id));
create policy "members see tasks"          on public.tasks for select to authenticated using (private.in_group(group_id) or (private.is_admin() and private.shared(group_id)));
create policy "admin manages tasks"        on public.tasks for all to authenticated using (private.is_admin() and private.shared(group_id)) with check (private.is_admin() and private.shared(group_id));
create policy "members see who did what"   on public.task_done for select to authenticated using (private.in_group(private.task_group(task_id)) or (private.is_admin() and private.shared(private.task_group(task_id))));
-- a member logs a live task in their own group, as themselves, for today (or this week)
create policy "members log tasks"          on public.task_done for insert to authenticated
  with check (player_id = auth.uid() and points is not null and private.in_group(private.task_group(task_id)) and private.task_today(task_id)
              and coalesce(private.task_owner(task_id, period) = auth.uid(), true));   -- claimed or assigned: only that person
-- tapped Done by mistake: undo your own, until the day is over
create policy "undo own task today"        on public.task_done for delete to authenticated
  using (player_id = auth.uid() and period = private.task_period(task_id));
create policy "admin removes task logs"    on public.task_done for delete to authenticated using (private.is_admin() and private.shared(private.task_group(task_id)));
create policy "members read notes"         on public.task_notes for select to authenticated using (private.in_group(private.task_group(task_id)) or (private.is_admin() and private.shared(private.task_group(task_id))));
create policy "members write notes"        on public.task_notes for insert to authenticated
  with check (player_id = auth.uid() and private.in_group(private.task_group(task_id)));
create policy "delete own notes"           on public.task_notes for delete to authenticated using (player_id = auth.uid() or (private.is_admin() and private.shared(private.task_group(task_id))));
create policy "members see claims"         on public.task_claims for select to authenticated using (private.in_group(private.task_group(task_id)) or (private.is_admin() and private.shared(private.task_group(task_id))));
-- a member claims an open chore for themselves; the admin can give anyone in the group today's turn
create policy "claim a chore"              on public.task_claims for insert to authenticated
  with check (private.task_open(task_id) and private.is_member(task_id, player_id)
              and (private.is_admin() or (player_id = auth.uid() and private.task_owner(task_id, period) is null)));
create policy "hand back a claim"          on public.task_claims for delete to authenticated using (player_id = auth.uid() or (private.is_admin() and private.shared(private.task_group(task_id))));

-- steps inside a task ("Morning routine": steroids, food, walk), for habit stacking. Each can be ticked on its own
-- and a day can be left part-done; the task itself is still ticked on its own, with or without every step.
create or replace function private.subtasks_ok(a text[]) returns boolean language sql immutable as $$
  select cardinality(a) between 1 and 12 and array_ndims(a) = 1
     and not exists (select 1 from unnest(a) s where s is null or char_length(trim(s)) not between 1 and 60 or s <> trim(s))
     and (select count(distinct s) from unnest(a) s) = cardinality(a) $$;
grant execute on function private.subtasks_ok(text[]) to authenticated;
alter table public.tasks add column if not exists subtasks text[];
alter table public.tasks drop constraint if exists tasks_subtasks;
alter table public.tasks add constraint tasks_subtasks check (subtasks is null or private.subtasks_ok(subtasks));
-- an "after…" cue (habit stacking on something you already do): "after morning coffee", stored without the "after"
alter table public.tasks add column if not exists cue text;
alter table public.tasks drop constraint if exists tasks_cue;
alter table public.tasks add constraint tasks_cue check (cue is null or (char_length(cue) between 1 and 60 and cue = btrim(cue)));
-- the two-minute version: a habit scaled right down ("put on running shoes"); doing it counts as done and keeps the
-- chain, marked as the small version, and scores no points
alter table public.tasks add column if not exists mini text;
alter table public.tasks drop constraint if exists tasks_mini;
alter table public.tasks add constraint tasks_mini check (mini is null or (char_length(mini) between 1 and 60 and mini = btrim(mini)));
-- v86: something to open straight from the tile: a web page or app link (https://…, e.g. an Audible or Apple Music link)
-- or a Siri Shortcut (shortcuts://run-shortcut?name=…). Nothing else: no javascript:, no other schemes.
-- v90: also an app's own link (audible://…, music://…, spotify://…): any lower-case scheme with ://, except the kinds
-- that run code, read files or reach plain web (Shortcuts has its own rule just above). x-callback-url links
-- (drafts://x-callback-url/create?text=…) are app links like any other.
create or replace function private.launch_ok(l text) returns boolean language sql immutable as $$
  select l is null or (char_length(l) <= 500 and (
     l ~ '^https://[^[:space:]<>"''\\]+$'
     -- Shortcuts: run or open one by name, plain or x-callback-url, with its extra details (input, text, x-success…);
     -- not Shortcuts' other actions (importing a shortcut from a web address, the gallery)
     or l ~ '^shortcuts://(x-callback-url/)?(run-shortcut|open-shortcut)\?name=[^[:space:]<>"''\\]+$'
     or (l ~ '^[a-z][a-z0-9+.-]{1,29}://[^[:space:]<>"''\\]*$'
         and split_part(l, ':', 1) not in ('javascript', 'vbscript', 'data', 'file', 'blob', 'about', 'http', 'https', 'ftp', 'ws', 'wss',
                                           'filesystem', 'view-source', 'chrome', 'intent', 'shortcuts')))) $$;
grant execute on function private.launch_ok(text) to authenticated;
alter table public.tasks add column if not exists launch text;
alter table public.tasks drop constraint if exists tasks_launch;
alter table public.tasks add constraint tasks_launch check (private.launch_ok(launch));
-- v89: what each step opens, one entry per step in the same order as subtasks (null for a step with none).
-- Kept beside subtasks rather than in it, so ticks (kept by a step's words) and everything reading subtasks stay as they were.
create or replace function private.step_links_ok(l text[], s text[]) returns boolean language sql immutable as $$
  select s is not null and array_ndims(l) = 1 and cardinality(l) = cardinality(s)
     and not exists (select 1 from unnest(l) x where not private.launch_ok(x)) $$;
grant execute on function private.step_links_ok(text[], text[]) to authenticated;
alter table public.tasks add column if not exists step_links text[];
alter table public.tasks drop constraint if exists tasks_step_links;
alter table public.tasks add constraint tasks_step_links check (step_links is null or private.step_links_ok(step_links, subtasks));
alter table public.task_done add column if not exists mini boolean not null default false;
grant insert (mini) on public.task_done to authenticated;
-- one row per step ticked, per day; kept by the step's words, so reordering the steps keeps today's ticks
create table if not exists public.task_steps (
  task_id uuid not null references public.tasks(id) on delete cascade,
  period date not null,
  step text not null,
  player_id uuid not null references public.players(id) on delete cascade on update cascade,
  done_at timestamptz not null default now(),
  primary key (task_id, period, step)
);
create index if not exists task_steps_player on public.task_steps (player_id);
-- a live task with this step, on today
create or replace function private.step_ok(t uuid, s text) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.tasks where id = t and active and removed_at is null and s = any(subtasks)) and private.task_today(t) $$;
revoke all on function private.step_ok(uuid, text) from public, anon;
grant execute on function private.step_ok(uuid, text) to authenticated;
create or replace function private.task_step_fill() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  new.player_id := auth.uid();
  new.period := private.task_period(new.task_id);
  new.done_at := now();
  return new;
end $$;
revoke all on function private.task_step_fill() from public, anon, authenticated;
drop trigger if exists task_step_fill on public.task_steps;
create trigger task_step_fill before insert on public.task_steps for each row execute function private.task_step_fill();
revoke all on public.task_steps from anon, authenticated;
grant select, delete on public.task_steps to authenticated;
grant insert (task_id, step) on public.task_steps to authenticated;
alter table public.task_steps enable row level security;
drop policy if exists "members see steps" on public.task_steps;
drop policy if exists "members tick steps" on public.task_steps;
drop policy if exists "untick steps today" on public.task_steps;
create policy "members see steps"  on public.task_steps for select to authenticated using (private.in_group(private.task_group(task_id)) or (private.is_admin() and private.shared(private.task_group(task_id))));
-- the same people who can tick the task: a member, as themselves, today, and only its owner while it's claimed or assigned
create policy "members tick steps" on public.task_steps for insert to authenticated
  with check (player_id = auth.uid() and private.in_group(private.task_group(task_id)) and private.step_ok(task_id, step)
              and coalesce(private.task_owner(task_id, period) = auth.uid(), true));
create policy "untick steps today" on public.task_steps for delete to authenticated
  using (period = private.task_period(task_id) and private.in_group(private.task_group(task_id))
         and coalesce(private.task_owner(task_id, period) = auth.uid(), true));

-- the scoreboard: each member's points this week (since Monday, UK time) and of all time. Runs as the
-- player asking, so it only ever counts what they're allowed to see.
create or replace function public.task_totals(g uuid)
  returns table (player_id uuid, week bigint, total bigint)
  language sql stable security invoker set search_path = public
  as $$ select d.player_id,
               coalesce(sum(d.points) filter (where d.period >= date_trunc('week', now() at time zone 'Europe/London')::date), 0),
               sum(d.points)
        from public.task_done d join public.tasks t on t.id = d.task_id
        where t.group_id = g group by d.player_id $$;
revoke all on function public.task_totals(uuid) from public, anon;
grant execute on function public.task_totals(uuid) to authenticated;

-- nicknames: only that column can change, and only on your own row (or by the admin)
revoke update on public.group_members from authenticated;
grant update (nickname) on public.group_members to authenticated;
drop policy if exists "name yourself in a group" on public.group_members;
create policy "name yourself in a group" on public.group_members for update to authenticated
  using (player_id = auth.uid()) with check (player_id = auth.uid());

-- invite codes: the admin makes one per group (6 letters and digits, no look-alikes such as O and 0);
-- anyone with a player name and the code can join for 14 days. Only the admin can read them.
create table if not exists public.group_invites (
  group_id uuid primary key references public.groups(id) on delete cascade,
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  made_at timestamptz not null default now()
);
alter table public.group_invites enable row level security;
revoke all on public.group_invites from anon, authenticated;
grant select, insert, update, delete on public.group_invites to authenticated;
drop policy if exists "admin manages invites" on public.group_invites;
create policy "admin manages invites" on public.group_invites for all to authenticated using (private.is_admin() and private.shared(group_id)) with check (private.is_admin() and private.shared(group_id));
-- wrong codes: 10 an hour per player, then a wait
create table if not exists private.join_tries (player_id uuid primary key, fails int not null default 0, since timestamptz not null default now());
revoke all on private.join_tries from public, anon, authenticated;
create or replace function public.join_group(p_code text) returns json
  language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); g uuid; c text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if me is null or not exists (select 1 from players where id = me) then return json_build_object('ok', false, 'why', 'player'); end if;
  if exists (select 1 from private.join_tries where player_id = me and fails >= 10 and since > now() - interval '1 hour') then
    return json_build_object('ok', false, 'why', 'locked'); end if;
  select group_id into g from group_invites where code = c and made_at > now() - interval '14 days';
  if g is null then   -- v108: or a circle's code
    select id into g from circles where code = c and code_at > now() - interval '30 days';
    if g is not null then
      if (select count(*) from circle_members where circle_id = g) >= 50 then return json_build_object('ok', false, 'why', 'full'); end if;
      if (select count(*) from circle_members where player_id = me) >= 20 then return json_build_object('ok', false, 'why', 'many'); end if;
      insert into circle_members (circle_id, player_id) values (g, me) on conflict do nothing;
      delete from private.join_tries where player_id = me;
      return json_build_object('ok', true, 'circle', g, 'name', (select name from circles where id = g));
    end if;
  end if;
  if g is null then
    insert into private.join_tries as j (player_id, fails, since) values (me, 1, now())
      on conflict (player_id) do update set
        fails = case when j.since > now() - interval '1 hour' then j.fails + 1 else 1 end,
        since = case when j.since > now() - interval '1 hour' then j.since else now() end;
    return json_build_object('ok', false, 'why', 'code');
  end if;
  insert into group_members (group_id, player_id) values (g, me) on conflict do nothing;
  delete from private.join_tries where player_id = me;
  return json_build_object('ok', true, 'group', g, 'name', (select name from groups where id = g));
end $$;
revoke all on function public.join_group(text) from public, anon;
grant execute on function public.join_group(text) to authenticated;
-- a tick made with no signal, sent when the phone's back online: counted for the moment it was ticked (at most
-- 24 hours ago, never in the future), on that day, by the same rules as ticking it then: a member, the task live and
-- on that day, not someone else's turn, not done already, points only inside its window (moved, if it was moved).
drop function if exists public.log_done(uuid, timestamptz);
create or replace function public.log_done(p_task uuid, p_at timestamptz, p_mini boolean default false) returns json
  language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); k public.tasks; at timestamptz := least(coalesce(p_at, now()), now());
        d date; per date; who uuid; sh int; outs boolean; mi boolean;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if at < now() - interval '24 hours' then return json_build_object('ok', false, 'why', 'old'); end if;
  select * into k from tasks where id = p_task and active and removed_at is null and created_at <= at + interval '1 minute';
  if not found or not private.in_group(k.group_id) then return json_build_object('ok', false, 'why', 'gone'); end if;
  d := (at at time zone 'Europe/London')::date;
  per := d;
  if (k.days >> (extract(isodow from d)::int - 1)) & 1 = 0 then return json_build_object('ok', false, 'why', 'offday'); end if;
  if exists (select 1 from task_done where task_id = k.id and period = per) then return json_build_object('ok', false, 'why', 'done'); end if;
  who := coalesce((select player_id from task_claims where task_id = k.id and period = per), k.assigned_to);
  if who is not null and who <> me and exists (select 1 from group_members where group_id = k.group_id and player_id = who) then
    return json_build_object('ok', false, 'why', 'theirs'); end if;
  sh := coalesce((select minutes from task_shift where task_id = k.id and day = d), 0);
  outs := k.opens is not null and not private.in_window(k.opens + make_interval(mins => sh), k.closes + make_interval(mins => sh), at);
  mi := coalesce(p_mini, false) and k.mini is not null;
  perform set_config('ff.sync', 'on', true);
  insert into task_done (task_id, period, player_id, points, done_at, outside, sent_late, mini)
    values (k.id, per, me, case when outs or mi then 0 else k.points end, at, outs, at < now() - interval '2 minutes', mi);
  perform set_config('ff.sync', '', true);
  return json_build_object('ok', true, 'points', case when outs or mi then 0 else k.points end, 'outside', outs, 'mini', mi);
end $$;
revoke all on function public.log_done(uuid, timestamptz, boolean) from public, anon;
grant execute on function public.log_done(uuid, timestamptz, boolean) to authenticated;
-- your own group: anyone with a player name can start one (up to 5), for themselves alone, with no points to begin with
create or replace function public.start_own(p_name text) returns uuid
  language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); g uuid; n text := left(trim(coalesce(p_name, '')), 40);
begin
  if me is null or not exists (select 1 from players where id = me) then raise exception 'no player' using errcode = '42501'; end if;
  if (select count(*) from groups where owner = me) >= 5 then raise exception 'too many groups' using errcode = '54000'; end if;
  insert into groups (name, word, points, owner) values (case when n = '' then 'Just me' else n end, 'habits', false, me) returning id into g;
  insert into group_members (group_id, player_id) values (g, me);
  return g;
end $$;
revoke all on function public.start_own(text) from public, anon;
grant execute on function public.start_own(text) to authenticated;
-- the owner runs their own group: renames it, picks its word and points, deletes it, and adds and edits its tasks
drop policy if exists "owner edits own group" on public.groups;
drop policy if exists "owner deletes own group" on public.groups;
drop policy if exists "owner adds own tasks" on public.tasks;
drop policy if exists "owner edits own tasks" on public.tasks;
drop policy if exists "members suggest tasks" on public.tasks;
create policy "owner edits own group"   on public.groups for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "owner deletes own group" on public.groups for delete to authenticated using (owner = auth.uid());
create policy "owner adds own tasks"    on public.tasks for insert to authenticated with check (private.own_group(group_id) and suggested_by is null);
create policy "owner edits own tasks"   on public.tasks for update to authenticated using (private.own_group(group_id)) with check (private.own_group(group_id) and suggested_by is null);
-- in a shared group a member suggests one; it's off, unassigned and theirs until the admin approves it (switches it on)
create policy "members suggest tasks"   on public.tasks for insert to authenticated
  with check (private.in_group(group_id) and private.shared(group_id) and suggested_by = auth.uid() and not active
              and assigned_to is null and removed_at is null and private.suggest_ok(group_id));
-- running late: move today's timed tasks that are yours (in your own group, or claimed by or assigned to you) later,
-- by 15 minutes to 4 hours, for today only. Only ones not done and not yet closed move, so a miss stays a miss;
-- a window never runs past midnight, and ones that already run overnight don't move. 0 puts today's back.
alter table public.task_shift enable row level security;
revoke all on public.task_shift from anon, authenticated;
grant select on public.task_shift to authenticated;
drop policy if exists "members see shifts" on public.task_shift;
create policy "members see shifts" on public.task_shift for select to authenticated
  using (private.in_group(private.task_group(task_id)) or (private.is_admin() and private.shared(private.task_group(task_id))));
create or replace function public.run_late(p_minutes int) returns int
  language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); today date := (now() at time zone 'Europe/London')::date;
        nowm int := extract(epoch from (now() at time zone 'Europe/London')::time)::int / 60; n int;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_minutes = 0 then
    delete from task_shift s where s.player_id = me and s.day = today
      and not exists (select 1 from task_done d where d.task_id = s.task_id and d.period = today);
    get diagnostics n = row_count; return n;
  end if;
  if p_minutes is null or p_minutes not between 15 and 240 then raise exception 'minutes' using errcode = '22023'; end if;
  with c as (
    select k.id, coalesce(s.minutes, 0) had,
           least(coalesce(s.minutes, 0) + p_minutes, 1439 - extract(epoch from k.closes)::int / 60) want
    from tasks k join groups g on g.id = k.group_id
      left join task_shift s on s.task_id = k.id and s.day = today
    where k.active and k.removed_at is null and k.every = 'day' and k.opens is not null and k.opens < k.closes
      and private.in_group(k.group_id) and private.task_today(k.id)
      and (g.owner = me or private.task_owner(k.id, today) = me)
      and not exists (select 1 from task_done d where d.task_id = k.id and d.period = today)
      and extract(epoch from k.closes)::int / 60 + coalesce(s.minutes, 0) > nowm
  ), up as (
    insert into task_shift (task_id, day, minutes, player_id) select id, today, want, me from c where want > had
    on conflict (task_id, day) do update set minutes = excluded.minutes, player_id = excluded.player_id, made_at = now()
    returning 1
  )
  select count(*) into n from up;
  delete from task_shift where day < today - 7;
  return n;
end $$;
revoke all on function public.run_late(int) from public, anon;
grant execute on function public.run_late(int) to authenticated;

-- ── Reminders ───────────────────────────────────────────────────────────
-- A phone that turns reminders on saves its push address here (through push_on, never directly).
-- Every 5 minutes the database finds timed tasks that have just opened, for members who could do them
-- and haven't, and hands those messages to the "push" function, which encrypts and sends them.
create table if not exists public.push_subs (
  endpoint text primary key check (char_length(endpoint) <= 1000
    and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com|[a-z0-9.-]+\.push\.apple\.com)/'),
  player_id uuid not null references public.players(id) on delete cascade on update cascade,
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{16,30}$'),
  created_at timestamptz not null default now()
);
create index if not exists push_subs_player on public.push_subs (player_id);
alter table public.push_subs enable row level security;
revoke all on public.push_subs from anon, authenticated;
-- turn reminders on for this phone (it moves to you if the phone was someone else's before)
create or replace function public.push_on(e text, k text, a text) returns boolean
  language sql security definer set search_path = public as $$
  insert into push_subs (endpoint, player_id, p256dh, auth) select e, auth.uid(), k, a where exists (select 1 from players where id = auth.uid())
  on conflict (endpoint) do update set player_id = excluded.player_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now()
  returning true $$;
create or replace function public.push_off(e text) returns void
  language sql security definer set search_path = public as $$ delete from push_subs where endpoint = e and player_id = auth.uid() $$;
revoke all on function public.push_on(text, text, text), public.push_off(text) from public, anon;
grant execute on function public.push_on(text, text, text), public.push_off(text) to authenticated;
-- each reminder once: per task, per day, per person
create table if not exists private.push_sent (task_id uuid not null, period date not null, player_id uuid not null, primary key (task_id, period, player_id));
revoke all on private.push_sent from public, anon, authenticated;
-- the reminders due now: timed daily tasks that opened in the last 15 minutes, on today, not done, and
-- free or theirs, for each member with reminders on. Records them as sent, so a reminder never repeats.
create or replace function private.push_due() returns jsonb
  language plpgsql security definer set search_path = public as $$
declare uk timestamp := now() at time zone 'Europe/London'; out jsonb;
begin
  delete from private.push_sent where period < uk::date - 2;
  with due as (
    select k.id task_id, private.task_period(k.id) per, m.player_id, k.name, k.closes + make_interval(mins => private.shift_min(k.id)) closes, k.points, g.name gname, g.points gpoints
    from tasks k join groups g on g.id = k.group_id join group_members m on m.group_id = k.group_id
    where k.active and k.removed_at is null and k.every = 'day' and k.opens is not null
      and mod(extract(epoch from (uk::time - (k.opens + make_interval(mins => private.shift_min(k.id)))))::int + 86400, 86400) < 900
      and private.task_today(k.id)
      and not exists (select 1 from task_done d where d.task_id = k.id and d.period = private.task_period(k.id))
      and coalesce(private.task_owner(k.id, private.task_period(k.id)) = m.player_id, true)
      and exists (select 1 from push_subs s where s.player_id = m.player_id)
      and not private.away_on(m.player_id, uk::date)
  ), fresh as (
    insert into private.push_sent (task_id, period, player_id) select task_id, per, player_id from due
    on conflict do nothing returning task_id, player_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth,
           'title', d.name, 'body', 'Open now until ' || to_char(d.closes, 'HH24:MI') || case when d.gpoints then ' · ' || d.points || ' point' || case when d.points = 1 then '' else 's' end else '' end || ' · ' || d.gname,
           'tag', d.task_id)), '[]'::jsonb) into out
  from fresh f join due d using (task_id, player_id) join push_subs s on s.player_id = f.player_id;
  return out;
end $$;
revoke all on function private.push_due() from public, anon, authenticated;
-- v104 the daily puzzle nudge: a phone that switches it on (a puzzle's Settings) gets one notification a day, if its
-- player hasn't finished any of today's puzzles: from 11am (UK) once someone has set the day's first score, or at
-- 5pm if nobody has. It names the first player (nickname). Nothing after 9pm.
alter table public.push_subs add column if not exists nudge boolean not null default false;
create or replace function public.push_nudge(e text, k text, a text, want boolean) returns boolean
  language sql security definer set search_path = public as $$
  insert into push_subs (endpoint, player_id, p256dh, auth, nudge) select e, auth.uid(), k, a, want where exists (select 1 from players where id = auth.uid())
  on conflict (endpoint) do update set player_id = excluded.player_id, p256dh = excluded.p256dh, auth = excluded.auth, nudge = excluded.nudge
  returning nudge $$;
revoke all on function public.push_nudge(text, text, text, boolean) from public, anon;
grant execute on function public.push_nudge(text, text, text, boolean) to authenticated;
create table if not exists private.nudge_sent (day int not null, player_id uuid not null, primary key (day, player_id));
revoke all on private.nudge_sent from public, anon, authenticated;
drop function if exists private.nudge_due();   -- an early draft took no argument
create or replace function private.nudge_due(at timestamptz default now()) returns jsonb   -- "at" is for testing
  language plpgsql security definer set search_path = public as $$
declare uk timestamp := at at time zone 'Europe/London'; d int := uk::date - date '2026-01-01'; who text; out jsonb;
begin
  if uk::time < time '11:00' or uk::time >= time '21:00' then return '[]'::jsonb; end if;
  select p.name into who from results r join players p on p.id = r.player_id where r.day = d order by r.created_at limit 1;
  if who is null and uk::time < time '17:00' then return '[]'::jsonb; end if;
  delete from private.nudge_sent where day < d - 2;
  with due as (
    select distinct s.player_id from push_subs s
    where s.nudge and not exists (select 1 from results r where r.player_id = s.player_id and r.day = d)
      and not private.away_on(s.player_id, uk::date)
  ), fresh as (
    insert into private.nudge_sent (day, player_id) select d, player_id from due on conflict do nothing returning player_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth,
           'title', 'Today’s puzzles',
           'body', case when who is null then 'Five new puzzles are waiting. Be first on today’s leaderboards.'
                        else who || ' has set today’s first score. Your turn!' end,
           'tag', 'nudge-' || d)), '[]'::jsonb) into out
  from fresh f join push_subs s on s.player_id = f.player_id and s.nudge;
  return out;
end $$;
revoke all on function private.nudge_due(timestamptz) from public, anon, authenticated;
-- the job: first forget phones whose push address has gone (the last run's answers), then send what's due
create table if not exists private.push_reqs (id bigint primary key, made_at timestamptz not null default now());
revoke all on private.push_reqs from public, anon, authenticated;
create or replace function private.push_run() returns void
  language plpgsql security definer set search_path = public as $$
declare msgs jsonb; r record; i int;
begin
  for r in select q.id, x.status_code, x.content from private.push_reqs q join net._http_response x on x.id = q.id loop
    if r.status_code = 200 then delete from push_subs where endpoint in (select jsonb_array_elements_text(r.content::jsonb -> 'gone')); end if;
    delete from private.push_reqs where id = r.id;
  end loop;
  delete from private.push_reqs where made_at < now() - interval '1 day';
  msgs := private.push_due() || private.nudge_due() || private.cheer_due() || private.claim_due();
  for i in 0 .. (jsonb_array_length(msgs) - 1) / 400 loop
    exit when jsonb_array_length(msgs) = 0;
    insert into private.push_reqs (id) select net.http_post(
      url := 'https://jrrmmempewnjsjhdmvjl.supabase.co/functions/v1/push',
      body := jsonb_build_object('msgs', (select coalesce(jsonb_agg(v order by o), '[]') from jsonb_array_elements(msgs) with ordinality a(v, o) where o > i * 400 and o <= (i + 1) * 400)),
      headers := jsonb_build_object('Content-Type', 'application/json',
                   'x-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron')),
      timeout_milliseconds := 30000);
  end loop;
end $$;
revoke all on function private.push_run() from public, anon, authenticated;
-- "Send a test": one reminder to each of your phones now, at most once every 30 seconds
create table if not exists private.push_tests (player_id uuid primary key, at timestamptz not null default now());
revoke all on private.push_tests from public, anon, authenticated;
create or replace function public.push_test() returns int
  language plpgsql security definer set search_path = public as $$
declare msgs jsonb; me uuid := auth.uid();
begin
  if me is null or exists (select 1 from private.push_tests where player_id = me and at > now() - interval '30 seconds') then return 0; end if;
  insert into private.push_tests (player_id) values (me) on conflict (player_id) do update set at = now();
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth,
           'title', 'Test reminder', 'body', 'Reminders are working on this phone.', 'tag', 'test')), '[]'::jsonb)
    into msgs from push_subs where player_id = me;
  if jsonb_array_length(msgs) > 0 then
    insert into private.push_reqs (id) select net.http_post(
      url := 'https://jrrmmempewnjsjhdmvjl.supabase.co/functions/v1/push',
      body := jsonb_build_object('msgs', msgs),
      headers := jsonb_build_object('Content-Type', 'application/json',
                   'x-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron')),
      timeout_milliseconds := 30000);
  end if;
  return jsonb_array_length(msgs);
end $$;
revoke all on function public.push_test() from public, anon;
grant execute on function public.push_test() to authenticated;
-- every 5 minutes, where the scheduler is available (Supabase; not a bare local Postgres)
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') and exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net;
    create extension if not exists pg_cron;
    perform cron.schedule('push-reminders', '*/5 * * * *', 'select private.push_run()');
  end if;
end $$;

-- ── Circles, cheers and rewards (v108) ──────────────────────────────────
-- A circle is a group of people for the puzzles ("The Lancashires", "Uni friends"). Anyone can make one, name it and
-- invite people with a code; whoever made it runs it (renames it, removes people, makes a new code): one organiser
-- each. Members see the circle, who's in it, a leaderboard of just them, cheers and a Sunday recap. Nobody outside a
-- circle can see it exists. Someone can be in several. Chore groups are separate and unchanged.
create table if not exists public.circles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 40),
  owner uuid not null references public.players(id) on delete cascade on update cascade,
  code text unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  code_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.circle_members (
  circle_id uuid not null references public.circles(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade on update cascade,
  joined_at timestamptz not null default now(),
  primary key (circle_id, player_id)
);
create index if not exists circle_members_player on public.circle_members (player_id);
create or replace function private.in_circle(c uuid) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.circle_members where circle_id = c and player_id = auth.uid()) $$;
-- are you and p in a circle together?
create or replace function private.circle_mate(p uuid) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.circle_members a join public.circle_members b on b.circle_id = a.circle_id
                       where a.player_id = auth.uid() and b.player_id = p) $$;
-- are you and p in a group together?
create or replace function private.group_mate(p uuid) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.group_members a join public.group_members b on b.group_id = a.group_id
                       where a.player_id = auth.uid() and b.player_id = p) $$;
revoke all on function private.in_circle(uuid), private.circle_mate(uuid), private.group_mate(uuid) from public, anon;
grant execute on function private.in_circle(uuid), private.circle_mate(uuid), private.group_mate(uuid) to authenticated;
alter table public.circles enable row level security;
alter table public.circle_members enable row level security;
revoke all on public.circles, public.circle_members from anon, authenticated;
-- the invite code is for its organiser only (through circle_code), so it isn't one of the columns members can read
grant select (id, name, owner, created_at), delete on public.circles to authenticated;
grant update (name) on public.circles to authenticated;
grant select, delete on public.circle_members to authenticated;
drop policy if exists "members see their circles" on public.circles;
create policy "members see their circles" on public.circles for select to authenticated using (private.in_circle(id));
drop policy if exists "the organiser renames" on public.circles;
create policy "the organiser renames" on public.circles for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
drop policy if exists "the organiser deletes" on public.circles;
create policy "the organiser deletes" on public.circles for delete to authenticated using (owner = auth.uid());
drop policy if exists "members see each other" on public.circle_members;
create policy "members see each other" on public.circle_members for select to authenticated using (private.in_circle(circle_id));
-- leave a circle (but not your own: delete it instead), or, as its organiser, remove someone else
drop policy if exists "leave or remove" on public.circle_members;
create policy "leave or remove" on public.circle_members for delete to authenticated using (
  (player_id = auth.uid() and not exists (select 1 from public.circles c where c.id = circle_id and c.owner = auth.uid()))
  or (player_id <> auth.uid() and exists (select 1 from public.circles c where c.id = circle_id and c.owner = auth.uid())));
-- make a circle: you run it and you're its first member. Up to 10 of your own, and up to 20 circles in all.
create or replace function public.make_circle(p_name text) returns uuid
  language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c uuid;
begin
  if me is null or not exists (select 1 from players where id = me) then raise exception 'player'; end if;
  if (select count(*) from circles where owner = me) >= 10 or (select count(*) from circle_members where player_id = me) >= 20 then raise exception 'too many circles'; end if;
  insert into circles (name, owner) values (trim(p_name), me) returning id into c;
  insert into circle_members (circle_id, player_id) values (c, me);
  return c;
end $$;
-- the circle's invite code, for its organiser: made when first asked for (or fresh = true), good for 30 days.
-- Never the same as a chore group's code, so one Join box takes both.
create or replace function public.circle_code(c uuid, fresh boolean default false) returns text
  language plpgsql security definer set search_path = public as $$
declare k text; tries int := 0;
begin
  if not exists (select 1 from circles where id = c and owner = auth.uid()) then return null; end if;
  select code into k from circles where id = c and code is not null and code_at > now() - interval '30 days';
  if k is not null and not fresh then return k; end if;
  loop
    k := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6));
    exit when not exists (select 1 from circles where code = k) and not exists (select 1 from group_invites where code = k);
    tries := tries + 1; if tries > 20 then raise exception 'no code'; end if;
  end loop;
  update circles set code = k, code_at = now() where id = c;
  return k;
end $$;
revoke all on function public.make_circle(text), public.circle_code(uuid, boolean) from public, anon;
grant execute on function public.make_circle(text), public.circle_code(uuid, boolean) to authenticated;

-- away mode (the table is with the chores): you set and clear your own; people in a group or circle with you can see it
alter table public.away enable row level security;
revoke all on public.away from anon, authenticated;
grant select, insert, delete on public.away to authenticated;
grant update (starts, ends) on public.away to authenticated;
drop policy if exists "see who's away" on public.away;
create policy "see who's away" on public.away for select to authenticated using (player_id = auth.uid() or private.group_mate(player_id) or private.circle_mate(player_id)
    or (private.is_admin() and exists (select 1 from public.group_members m join public.groups g on g.id = m.group_id where m.player_id = away.player_id and g.owner is null)));   -- the admin runs shared groups without being in them
drop policy if exists "set your own away" on public.away;
create policy "set your own away" on public.away for insert to authenticated with check (player_id = auth.uid());
drop policy if exists "change your own away" on public.away;
create policy "change your own away" on public.away for update to authenticated using (player_id = auth.uid()) with check (player_id = auth.uid());
drop policy if exists "end your own away" on public.away;
create policy "end your own away" on public.away for delete to authenticated using (player_id = auth.uid());

-- Cheers: one tap on a circle-mate's puzzle result today, or on a groupmate's finished chore or habit. Each one once
-- per thing; they see it next time they open the app, and get a notification if their phone has them on.
create table if not exists public.cheers (
  id bigint generated always as identity primary key,
  from_id uuid not null references public.players(id) on delete cascade on update cascade,
  to_id uuid not null references public.players(id) on delete cascade on update cascade,
  kind text not null check (kind in ('result', 'done')),
  ref text not null check (char_length(ref) <= 80),      -- result: game:day; done: task id:period
  label text not null check (char_length(label) <= 80),  -- the puzzle's or chore's name, for the message
  seen boolean not null default false,
  pushed boolean not null default false,
  created_at timestamptz not null default now(),
  unique (from_id, to_id, kind, ref)
);
create index if not exists cheers_to on public.cheers (to_id, created_at);
alter table public.cheers enable row level security;
revoke all on public.cheers from anon, authenticated;
grant select on public.cheers to authenticated;
drop policy if exists "your own cheers" on public.cheers;
create policy "your own cheers" on public.cheers for select to authenticated using (to_id = auth.uid() or from_id = auth.uid());
create or replace function public.cheer(p_to uuid, p_kind text, p_ref text) returns json
  language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); lab text; g text; d int; t uuid; per date; today int := (now() at time zone 'Europe/London')::date - date '2026-01-01';
begin
  if me is null or p_to is null or p_to = me then return json_build_object('ok', false, 'why', 'who'); end if;
  if (select count(*) from cheers where from_id = me and created_at > now() - interval '1 day') >= 200 then return json_build_object('ok', false, 'why', 'many'); end if;
  if p_kind = 'result' then
    g := split_part(p_ref, ':', 1); d := nullif(split_part(p_ref, ':', 2), '')::int;
    lab := case g when 'fivefold' then 'Fivefold' when 'groups' then 'Four' when 'search' then 'Search' when 'logic' then 'Logic' when 'path' then 'Path' end;
    if lab is null or d is null or abs(d - today) > 1 or not private.circle_mate(p_to)
       or not exists (select 1 from results where player_id = p_to and game = g and day = d) then return json_build_object('ok', false, 'why', 'no'); end if;
  elsif p_kind = 'done' then
    t := nullif(split_part(p_ref, ':', 1), '')::uuid; per := nullif(split_part(p_ref, ':', 2), '')::date;
    select k.name into lab from tasks k where k.id = t and private.in_group(k.group_id)
      and exists (select 1 from task_done x where x.task_id = t and x.period = per and x.player_id = p_to);
    if lab is null or per < (now() at time zone 'Europe/London')::date - 7 then return json_build_object('ok', false, 'why', 'no'); end if;
  else return json_build_object('ok', false, 'why', 'kind');
  end if;
  insert into cheers (from_id, to_id, kind, ref, label) values (me, p_to, p_kind, p_ref, lab) on conflict do nothing;
  return json_build_object('ok', true);
end $$;
-- you've seen your cheers (the app shows them once)
create or replace function public.cheers_seen() returns void
  language sql security definer set search_path = public as $$ update cheers set seen = true where to_id = auth.uid() and not seen $$;
-- how many cheers each member of a circle has had since a moment, for the Sunday recap
create or replace function public.circle_cheers(c uuid, since timestamptz) returns table (player_id uuid, n int)
  language sql stable security definer set search_path = public as $$
  select m.player_id, (select count(*)::int from cheers x where x.to_id = m.player_id and x.created_at >= since)
  from circle_members m where m.circle_id = c and private.in_circle(c) $$;
revoke all on function public.cheer(uuid, text, text), public.cheers_seen(), public.circle_cheers(uuid, timestamptz) from public, anon;
grant execute on function public.cheer(uuid, text, text), public.cheers_seen(), public.circle_cheers(uuid, timestamptz) to authenticated;
-- the push job's share: cheers from the last two hours not yet sent, to each of the person's phones
create or replace function private.cheer_due() returns jsonb
  language plpgsql security definer set search_path = public as $$
declare out jsonb;
begin
  with fresh as (
    update cheers set pushed = true where not pushed and not seen and created_at > now() - interval '2 hours'
    returning id, from_id, to_id, kind, label
  )
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth,
           'title', 'Cheers from ' || coalesce(nullif(m.nickname, ''), p.name),
           'body', case when f.kind = 'result' then 'For your ' || f.label || ' today 👏' else 'For ' || f.label || ' 👏' end,
           'tag', case when f.kind = 'result' then 'cheer-p-' else 'cheer-d-' end || f.id)), '[]'::jsonb) into out
  from fresh f join players p on p.id = f.from_id join push_subs s on s.player_id = f.to_id
  left join lateral (select gm.nickname from group_members gm join group_members gm2 on gm2.group_id = gm.group_id
                     where gm.player_id = f.from_id and gm2.player_id = f.to_id and gm.nickname is not null limit 1) m on true;
  return out;
end $$;
revoke all on function private.cheer_due() from public, anon, authenticated;

-- Rewards: in a shared group that keeps points, the organiser sets rewards ("50 points = choose Friday's film").
-- A member claims one; the organiser approves or declines; an approved (or waiting) claim spends the points.
create table if not exists public.rewards (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  cost int not null check (cost between 1 and 100000),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists rewards_group on public.rewards (group_id);
create table if not exists public.reward_claims (
  id uuid primary key default gen_random_uuid(),
  reward_id uuid references public.rewards(id) on delete set null,
  group_id uuid not null references public.groups(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade on update cascade,
  name text not null,
  cost int not null,
  status text not null default 'waiting' check (status in ('waiting', 'yes', 'no')),
  made_at timestamptz not null default now(),
  decided_at timestamptz,
  pushed boolean not null default false,
  told boolean not null default false
);
create index if not exists reward_claims_group on public.reward_claims (group_id, player_id);
alter table public.rewards enable row level security;
alter table public.reward_claims enable row level security;
revoke all on public.rewards, public.reward_claims from anon, authenticated;
grant select, insert, delete on public.rewards to authenticated;
grant update (name, cost, active) on public.rewards to authenticated;
grant select, delete on public.reward_claims to authenticated;
drop policy if exists "members see rewards" on public.rewards;
create policy "members see rewards" on public.rewards for select to authenticated using (private.in_group(group_id) or (private.is_admin() and private.shared(group_id)));
drop policy if exists "the organiser sets rewards" on public.rewards;
create policy "the organiser sets rewards" on public.rewards for all to authenticated using (private.is_admin() and private.shared(group_id)) with check (private.is_admin() and private.shared(group_id));
drop policy if exists "members see claims" on public.reward_claims;
create policy "members see claims" on public.reward_claims for select to authenticated using (private.in_group(group_id) or (private.is_admin() and private.shared(group_id)));
drop policy if exists "take back a waiting claim" on public.reward_claims;
create policy "take back a waiting claim" on public.reward_claims for delete to authenticated using (player_id = auth.uid() and status = 'waiting');
-- points to spend: everything earned in the group, less claims waiting or approved
create or replace function private.balance(g uuid, p uuid) returns int
  language sql stable security definer set search_path = public as $$
  select (coalesce((select sum(d.points) from task_done d join tasks k on k.id = d.task_id where k.group_id = g and d.player_id = p), 0)
        - coalesce((select sum(cost) from reward_claims where group_id = g and player_id = p and status <> 'no'), 0))::int $$;
revoke all on function private.balance(uuid, uuid) from public, anon, authenticated;
create or replace function public.claim_reward(r uuid) returns json
  language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); w rewards;
begin
  select * into w from rewards where id = r and active;
  if w.id is null or not private.in_group(w.group_id) or not private.shared(w.group_id)
     or not (select points from groups where id = w.group_id) then return json_build_object('ok', false, 'why', 'gone'); end if;
  if (select count(*) from reward_claims where group_id = w.group_id and player_id = me and status = 'waiting') >= 3 then return json_build_object('ok', false, 'why', 'many'); end if;
  if private.balance(w.group_id, me) < w.cost then return json_build_object('ok', false, 'why', 'points'); end if;
  insert into reward_claims (reward_id, group_id, player_id, name, cost) values (w.id, w.group_id, me, w.name, w.cost);
  return json_build_object('ok', true, 'left', private.balance(w.group_id, me));
end $$;
create or replace function public.decide_claim(c uuid, ok boolean) returns boolean
  language plpgsql security definer set search_path = public as $$
begin
  update reward_claims set status = case when ok then 'yes' else 'no' end, decided_at = now()
  where id = c and status = 'waiting' and private.is_admin() and private.shared(group_id);
  return found;
end $$;
revoke all on function public.claim_reward(uuid), public.decide_claim(uuid, boolean) from public, anon;
grant execute on function public.claim_reward(uuid), public.decide_claim(uuid, boolean) to authenticated;
-- the push job's share: a new claim to the organisers' phones; a decision to the claimant's
create or replace function private.claim_due() returns jsonb
  language plpgsql security definer set search_path = public as $$
declare a jsonb; b jsonb;
begin
  with fresh as (update reward_claims set pushed = true where not pushed and made_at > now() - interval '1 day' and status = 'waiting'
                 returning id, group_id, player_id, name, cost)
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth,
           'title', 'Reward claimed',
           'body', coalesce(nullif(gm.nickname, ''), p.name) || ' would like “' || f.name || '” (' || f.cost || ' points) · ' || g.name,
           'tag', 'claim-' || f.id)), '[]'::jsonb) into a
  from fresh f join groups g on g.id = f.group_id join players p on p.id = f.player_id
  left join group_members gm on gm.group_id = f.group_id and gm.player_id = f.player_id
  join admins ad on true join push_subs s on s.player_id = ad.id;
  with fresh as (update reward_claims set told = true where not told and status <> 'waiting' and decided_at > now() - interval '1 day'
                 returning id, player_id, name, status)
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth,
           'title', case when f.status = 'yes' then 'Reward approved' else 'Reward declined' end,
           'body', case when f.status = 'yes' then '“' || f.name || '” is yours. Enjoy!' else '“' || f.name || '”: not this time. Your points are back.' end,
           'tag', 'claim-' || f.id)), '[]'::jsonb) into b
  from fresh f join push_subs s on s.player_id = f.player_id;
  return a || b;
end $$;
revoke all on function private.claim_due() from public, anon, authenticated;

-- ── Questions, polls and the family quiz (v109) ──────────────────────────────
-- All per circle. The question of the day comes from a fixed bank in the app (src/family/bank.js); each circle walks
-- the bank in its own order, so a question comes back only after 1,025 days. Answers show to the others once you've
-- answered. Polls: anyone in the circle, 2 to 4 answers and an optional "other". The quiz: everyone answers short
-- questions about themselves (20 to start, then 2 a day); once everyone in a circle has answered one, it can be asked
-- about any of them, once a year at most for each person.
create table if not exists public.qotd_answers (
  circle_id uuid not null references public.circles(id) on delete cascade,
  day date not null,
  q smallint not null check (q between 0 and 1999),
  player_id uuid not null default auth.uid() references public.players(id) on delete cascade on update cascade,
  body text not null check (char_length(btrim(body)) between 1 and 280),
  created_at timestamptz not null default now(),
  primary key (circle_id, day, player_id)
);
create or replace function private.qotd_said(c uuid, d date) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.qotd_answers where circle_id = c and day = d and player_id = auth.uid()) $$;
revoke all on function private.qotd_said(uuid, date) from public, anon;
grant execute on function private.qotd_said(uuid, date) to authenticated;
alter table public.qotd_answers enable row level security;
revoke all on public.qotd_answers from anon, authenticated;
grant select, insert, delete on public.qotd_answers to authenticated;
grant update (body) on public.qotd_answers to authenticated;
drop policy if exists "see answers once you've answered" on public.qotd_answers;
create policy "see answers once you've answered" on public.qotd_answers for select to authenticated
  using (private.in_circle(circle_id) and (player_id = auth.uid() or private.qotd_said(circle_id, day)));
drop policy if exists "answer today's question" on public.qotd_answers;
create policy "answer today's question" on public.qotd_answers for insert to authenticated
  with check (player_id = auth.uid() and private.in_circle(circle_id) and day = (now() at time zone 'Europe/London')::date);
drop policy if exists "change your answer today" on public.qotd_answers;
create policy "change your answer today" on public.qotd_answers for update to authenticated
  using (player_id = auth.uid() and day = (now() at time zone 'Europe/London')::date) with check (player_id = auth.uid());
drop policy if exists "take back your answer" on public.qotd_answers;
create policy "take back your answer" on public.qotd_answers for delete to authenticated using (player_id = auth.uid());

create table if not exists public.polls (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  made_by uuid not null default auth.uid() references public.players(id) on delete cascade on update cascade,
  question text not null check (char_length(btrim(question)) between 1 and 140),
  options text[] not null check (array_length(options, 1) between 2 and 4 and array_position(options, null) is null),
  other boolean not null default false,
  closes_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (closes_at > created_at and closes_at <= created_at + interval '7 days')
);
create index if not exists polls_circle on public.polls (circle_id, created_at desc);
create or replace function private.poll_ok() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from unnest(new.options) o where char_length(btrim(o)) not between 1 and 60) then raise exception 'option length'; end if;
  if (select count(*) from public.polls where made_by = new.made_by and created_at > now() - interval '1 day') >= 10 then raise exception 'too many polls today'; end if;
  return new;
end $$;
drop trigger if exists poll_ok on public.polls;
create trigger poll_ok before insert on public.polls for each row execute function private.poll_ok();
alter table public.polls enable row level security;
revoke all on public.polls from anon, authenticated;
grant select, insert, delete on public.polls to authenticated;
drop policy if exists "circle sees its polls" on public.polls;
create policy "circle sees its polls" on public.polls for select to authenticated using (private.in_circle(circle_id));
drop policy if exists "anyone in the circle asks" on public.polls;
create policy "anyone in the circle asks" on public.polls for insert to authenticated
  with check (made_by = auth.uid() and private.in_circle(circle_id));
drop policy if exists "the asker or organiser removes" on public.polls;
create policy "the asker or organiser removes" on public.polls for delete to authenticated
  using (made_by = auth.uid() or exists (select 1 from public.circles c where c.id = circle_id and c.owner = auth.uid()));

create table if not exists public.poll_votes (
  poll_id uuid not null references public.polls(id) on delete cascade,
  player_id uuid not null default auth.uid() references public.players(id) on delete cascade on update cascade,
  choice smallint check (choice between 0 and 3),
  other text check (char_length(btrim(other)) between 1 and 60),
  created_at timestamptz not null default now(),
  primary key (poll_id, player_id),
  check ((choice is null) <> (other is null))
);
create or replace function private.vote_ok(p uuid, ch smallint, oth text) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.polls x where x.id = p and private.in_circle(x.circle_id) and x.closes_at > now()
                         and (ch is null or ch < array_length(x.options, 1)) and (oth is null or x.other)) $$;
create or replace function private.poll_seen(p uuid) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.polls x where x.id = p and private.in_circle(x.circle_id)) $$;
revoke all on function private.vote_ok(uuid, smallint, text), private.poll_seen(uuid) from public, anon;
grant execute on function private.vote_ok(uuid, smallint, text), private.poll_seen(uuid) to authenticated;
alter table public.poll_votes enable row level security;
revoke all on public.poll_votes from anon, authenticated;
grant select, insert, delete on public.poll_votes to authenticated;
grant update (choice, other) on public.poll_votes to authenticated;
drop policy if exists "circle sees the votes" on public.poll_votes;
create policy "circle sees the votes" on public.poll_votes for select to authenticated using (private.poll_seen(poll_id));
drop policy if exists "vote while it's open" on public.poll_votes;
create policy "vote while it's open" on public.poll_votes for insert to authenticated
  with check (player_id = auth.uid() and private.vote_ok(poll_id, choice, other));
drop policy if exists "change your vote while it's open" on public.poll_votes;
create policy "change your vote while it's open" on public.poll_votes for update to authenticated
  using (player_id = auth.uid()) with check (player_id = auth.uid() and private.vote_ok(poll_id, choice, other));
drop policy if exists "take back your vote" on public.poll_votes;
create policy "take back your vote" on public.poll_votes for delete to authenticated
  using (player_id = auth.uid() and private.vote_ok(poll_id, null, null));

-- your answers about yourself (shared by all your circles). Only you can read them; the quiz shows them through quiz_today.
-- An empty body is a question you skipped.
create table if not exists public.quiz_facts (
  player_id uuid not null default auth.uid() references public.players(id) on delete cascade on update cascade,
  q smallint not null check (q between 0 and 1999),
  body text not null check (char_length(body) <= 80),
  created_at timestamptz not null default now(),
  primary key (player_id, q)
);
alter table public.quiz_facts enable row level security;
revoke all on public.quiz_facts from anon, authenticated;
grant select, insert on public.quiz_facts to authenticated;
grant update (body) on public.quiz_facts to authenticated;
drop policy if exists "your own answers" on public.quiz_facts;
create policy "your own answers" on public.quiz_facts for select to authenticated using (player_id = auth.uid());
drop policy if exists "answer about yourself" on public.quiz_facts;
create policy "answer about yourself" on public.quiz_facts for insert to authenticated with check (player_id = auth.uid());
drop policy if exists "change your answer" on public.quiz_facts;
create policy "change your answer" on public.quiz_facts for update to authenticated using (player_id = auth.uid()) with check (player_id = auth.uid());

-- a circle's quiz questions for a day, picked once (by the first to open it) and the same for everyone. Not readable
-- directly: the answer is in here.
create table if not exists public.circle_quiz (
  circle_id uuid not null references public.circles(id) on delete cascade,
  day date not null,
  n smallint not null check (n between 0 and 4),
  q smallint not null,
  about uuid not null references public.players(id) on delete cascade on update cascade,
  style text not null check (style in ('mc', 'who')),
  options jsonb not null,
  said text,                -- guess who: the answer everyone sees (the person is the secret)
  answer text not null,
  primary key (circle_id, day, n)
);
create index if not exists circle_quiz_about on public.circle_quiz (circle_id, q, about, day);
alter table public.circle_quiz enable row level security;
revoke all on public.circle_quiz from anon, authenticated;
create table if not exists public.quiz_guesses (
  circle_id uuid not null,
  day date not null,
  n smallint not null,
  player_id uuid not null references public.players(id) on delete cascade on update cascade,
  pick text not null,
  right_ boolean not null,
  created_at timestamptz not null default now(),
  primary key (circle_id, day, n, player_id),
  foreign key (circle_id, day, n) references public.circle_quiz (circle_id, day, n) on delete cascade
);
alter table public.quiz_guesses enable row level security;
revoke all on public.quiz_guesses from anon, authenticated;

-- today's quiz for circle c: picks up to 3 questions the first time it's asked for. A question can be asked about
-- someone once everyone now in the circle has answered it; the same question about the same person waits a year.
create or replace function public.quiz_today(c uuid) returns jsonb
  language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'Europe/London')::date; nm int; r record; k int := 0; opts jsonb; ans text;
begin
  if auth.uid() is null or not private.in_circle(c) then return null; end if;
  if not exists (select 1 from public.circle_quiz where circle_id = c and day = d) then
    perform pg_advisory_xact_lock(hashtext('quiz' || c::text));
  end if;
  if not exists (select 1 from public.circle_quiz where circle_id = c and day = d) then
    select count(*) into nm from public.circle_members where circle_id = c;
    if nm >= 2 then
      for r in
        with mem as (select player_id from public.circle_members where circle_id = c),
        ready as (select f.q from public.quiz_facts f join mem using (player_id) where btrim(f.body) <> ''
                  group by f.q having count(*) = nm),
        pairs as (select ready.q, f.player_id about, f.body,
                    (select count(distinct lower(btrim(g.body))) from public.quiz_facts g join mem m2 on m2.player_id = g.player_id where g.q = ready.q) kinds
                  from ready join public.quiz_facts f on f.q = ready.q join mem on mem.player_id = f.player_id
                  where not exists (select 1 from public.circle_quiz z where z.circle_id = c and z.q = ready.q and z.about = f.player_id and z.day > d - 364))
        select distinct on (q) * from (select * from pairs order by random()) x order by q, random()
      loop
        exit when k >= 3;
        if nm >= 3 and random() < 0.5 then
          -- guess who said it: the answer and up to 3 other people, as player ids
          select jsonb_agg(p order by random()) into opts from (
            select r.about p union all (select player_id from public.circle_members where circle_id = c and player_id <> r.about order by random() limit 3)) s;
          insert into public.circle_quiz (circle_id, day, n, q, about, style, options, said, answer) values (c, d, k, r.q, r.about, 'who', opts, r.body, r.about::text);
          k := k + 1;
        elsif r.kinds >= 2 then
          -- multiple choice: their answer and up to 3 different answers from the others
          select jsonb_agg(b order by random()) into opts from (
            select r.body b union all (select b from (select distinct on (lower(btrim(g.body))) g.body b from public.quiz_facts g
              join public.circle_members m on m.player_id = g.player_id and m.circle_id = c
              where g.q = r.q and g.player_id <> r.about and btrim(g.body) <> '' and lower(btrim(g.body)) <> lower(btrim(r.body))) o order by random() limit 3)) s;
          insert into public.circle_quiz (circle_id, day, n, q, about, style, options, answer) values (c, d, k, r.q, r.about, 'mc', opts, r.body);
          k := k + 1;
        end if;
      end loop;
    end if;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('n', z.n, 'q', z.q, 'about', z.about, 'style', z.style, 'options', z.options, 'said', z.said,
      'pick', g.pick, 'right', g.right_,
      'answer', case when g.player_id is not null or z.about = auth.uid() then z.answer end,
      'guessed', (select count(*) from public.quiz_guesses x where (x.circle_id, x.day, x.n) = (z.circle_id, z.day, z.n)),
      'got', (select count(*) from public.quiz_guesses x where (x.circle_id, x.day, x.n) = (z.circle_id, z.day, z.n) and x.right_)) order by z.n)
    from public.circle_quiz z left join public.quiz_guesses g on (g.circle_id, g.day, g.n) = (z.circle_id, z.day, z.n) and g.player_id = auth.uid()
    where z.circle_id = c and z.day = d), '[]'::jsonb);
end $$;
revoke all on function public.quiz_today(uuid) from public, anon;
grant execute on function public.quiz_today(uuid) to authenticated;

create or replace function public.quiz_guess(c uuid, p_n smallint, p_pick text) returns jsonb
  language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'Europe/London')::date; z public.circle_quiz; ok boolean;
begin
  if auth.uid() is null or not private.in_circle(c) then return jsonb_build_object('ok', false); end if;
  select * into z from public.circle_quiz where circle_id = c and day = d and n = p_n;
  if not found or z.about = auth.uid() then return jsonb_build_object('ok', false); end if;
  if not z.options ? p_pick then return jsonb_build_object('ok', false); end if;
  ok := case when z.style = 'who' then p_pick = z.about::text else lower(btrim(p_pick)) = lower(btrim(z.answer)) end;
  insert into public.quiz_guesses (circle_id, day, n, player_id, pick, right_) values (c, d, p_n, auth.uid(), p_pick, ok)
    on conflict do nothing;
  if not found then return jsonb_build_object('ok', false, 'why', 'done'); end if;
  return jsonb_build_object('ok', true, 'right', ok, 'answer', z.answer);
end $$;
revoke all on function public.quiz_guess(uuid, smallint, text) from public, anon;
grant execute on function public.quiz_guess(uuid, smallint, text) to authenticated;

-- how many in circle c have answered each of these questions about themselves (so the app can say "3 of 4 ready")
create or replace function public.quiz_ready(c uuid) returns jsonb
  language sql stable security definer set search_path = public as $$
  select case when private.in_circle(c) then coalesce((select jsonb_object_agg(q, n) from (
    select f.q, count(*) n from public.quiz_facts f join public.circle_members m on m.player_id = f.player_id and m.circle_id = c
    where btrim(f.body) <> '' group by f.q) s), '{}'::jsonb) end $$;
revoke all on function public.quiz_ready(uuid) from public, anon;
grant execute on function public.quiz_ready(uuid) to authenticated;

-- who's taking part: points for joining in, this week (from Monday) and over the last year.
-- Today's question 3 · a poll asked 2 · a vote 1 · a quiz guess 1, right 2 more · a question about yourself 1 · a cheer 1
create or replace function public.circle_engagement(c uuid) returns jsonb
  language sql stable security definer set search_path = public as $$
  with mem as (select player_id from public.circle_members where circle_id = c),
  mon as (select (now() at time zone 'Europe/London')::date - ((extract(isodow from (now() at time zone 'Europe/London')::date)::int + 6) % 7) d),
  ev as (
    select player_id p, day d, 3 pts, 'q' k from public.qotd_answers where circle_id = c
    union all select made_by, (created_at at time zone 'Europe/London')::date, 2, 'p' from public.polls where circle_id = c
    union all select v.player_id, (v.created_at at time zone 'Europe/London')::date, 1, 'v' from public.poll_votes v join public.polls x on x.id = v.poll_id where x.circle_id = c
    union all select player_id, day, case when right_ then 3 else 1 end, case when right_ then 'r' else 'g' end from public.quiz_guesses where circle_id = c
    union all select f.player_id, (f.created_at at time zone 'Europe/London')::date, 1, 'f' from public.quiz_facts f join mem using (player_id) where btrim(f.body) <> ''
    union all select h.from_id, (h.created_at at time zone 'Europe/London')::date, 1, 'c' from public.cheers h join mem a on a.player_id = h.from_id join mem b on b.player_id = h.to_id)
  select case when private.in_circle(c) then coalesce((select jsonb_agg(jsonb_build_object('player_id', m.player_id,
      'week', coalesce((select sum(pts) from ev, mon where ev.p = m.player_id and ev.d >= mon.d), 0),
      'total', coalesce((select sum(pts) from ev where ev.p = m.player_id and ev.d > (now() at time zone 'Europe/London')::date - 365), 0),
      'right', (select count(*) from ev where ev.p = m.player_id and ev.k = 'r'),
      'days', (select count(distinct ev.d) from ev, mon where ev.p = m.player_id and ev.d >= mon.d)))
    from mem m), '[]'::jsonb) end $$;
revoke all on function public.circle_engagement(uuid) from public, anon;
grant execute on function public.circle_engagement(uuid) to authenticated;

-- ── One thing: circles run their own chores (v111) ───────────────────────────
-- Groups and circles were two lists of the same people. Now a circle is the only shared thing: its chore lists
-- ("Dog care", "Kitchen care") are groups with circle_id set, and their members are always the circle's members (kept
-- in step by triggers, so the chore rules above work unchanged). Your own habit lists stay personal (owner set).
-- Roles: the circle's owner is its lead admin; the lead or any admin can make others admins; only the lead hands the
-- lead to another member. Admins decide who may add chores (can_add) and set points; anyone else can still suggest.
-- The site admin keeps oversight of every shared list (owner is null), as before.
alter table public.groups add column if not exists circle_id uuid references public.circles(id) on delete set null;
create index if not exists groups_circle on public.groups (circle_id);
alter table public.circle_members add column if not exists admin boolean not null default false;
alter table public.circle_members add column if not exists can_add boolean not null default false;
-- is the person asking an admin of circle c (the lead counts)?
create or replace function private.circle_admin(c uuid) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.circles where id = c and owner = auth.uid())
            or exists (select 1 from public.circle_members where circle_id = c and player_id = auth.uid() and admin) $$;
-- who runs a shared list: the site admin, or an admin of its circle
create or replace function private.boss(g uuid) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.groups where id = g and owner is null
                       and (private.is_admin() or (circle_id is not null and private.circle_admin(circle_id)))) $$;
-- may add and edit chores on a circle's list (admins always; others if an admin allowed it)
create or replace function private.can_add(g uuid) returns boolean
  language sql stable security definer set search_path = public
  as $$ select private.boss(g) or exists (select 1 from public.groups k join public.circle_members m on m.circle_id = k.circle_id
                                           where k.id = g and m.player_id = auth.uid() and m.can_add) $$;
revoke all on function private.circle_admin(uuid), private.boss(uuid), private.can_add(uuid) from public, anon;
grant execute on function private.circle_admin(uuid), private.boss(uuid), private.can_add(uuid) to authenticated;

-- membership in step: join or leave a circle, and you join or leave its lists; a new list gets everyone
create or replace function private.circle_sync() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'circle_members' and tg_op = 'INSERT' then
    insert into group_members (group_id, player_id) select id, new.player_id from groups where circle_id = new.circle_id on conflict do nothing;
  elsif tg_table_name = 'circle_members' and tg_op = 'DELETE' then
    delete from group_members m using groups g where g.id = m.group_id and g.circle_id = old.circle_id and m.player_id = old.player_id;
  elsif tg_table_name = 'groups' and new.circle_id is not null and (tg_op = 'INSERT' or new.circle_id is distinct from old.circle_id) then
    insert into group_members (group_id, player_id) select new.id, player_id from circle_members where circle_id = new.circle_id on conflict do nothing;
  end if;
  return null;
end $$;
revoke all on function private.circle_sync() from public, anon, authenticated;
drop trigger if exists circle_sync on public.circle_members;
create trigger circle_sync after insert or delete on public.circle_members for each row execute function private.circle_sync();
drop trigger if exists circle_sync on public.groups;
create trigger circle_sync after insert or update of circle_id on public.groups for each row execute function private.circle_sync();

-- a list joins a circle only if it's a shared list and you're an admin of that circle (or the site admin)
create or replace function private.list_ok() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  if new.circle_id is not null and (tg_op = 'INSERT' or new.circle_id is distinct from old.circle_id)
     and (new.owner is not null or (auth.uid() is not null and not private.is_admin() and not private.circle_admin(new.circle_id))) then
    raise exception 'list' using errcode = '42501'; end if;
  return new;
end $$;
revoke all on function private.list_ok() from public, anon, authenticated;
drop trigger if exists list_ok on public.groups;
create trigger list_ok before insert or update on public.groups for each row execute function private.list_ok();
-- points are the admins' to set: a chore added by anyone else gets 10, and only an admin can change them
create or replace function private.points_lock() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or coalesce(current_setting('ff.sync', true), '') = 'on' then return new; end if;
  if exists (select 1 from groups where id = new.group_id and circle_id is not null) and not private.boss(new.group_id) then
    if tg_op = 'INSERT' then new.points := 10; else new.points := old.points; end if;
  end if;
  return new;
end $$;
revoke all on function private.points_lock() from public, anon, authenticated;
drop trigger if exists points_lock on public.tasks;
create trigger points_lock before insert or update on public.tasks for each row execute function private.points_lock();

-- circle admins run their circle's lists, as the site admin does
drop policy if exists "circle admins edit lists" on public.groups;
create policy "circle admins edit lists" on public.groups for update to authenticated
  using (circle_id is not null and private.circle_admin(circle_id)) with check (owner is null and circle_id is not null and private.circle_admin(circle_id));
drop policy if exists "circle admins delete lists" on public.groups;
create policy "circle admins delete lists" on public.groups for delete to authenticated using (owner is null and circle_id is not null and private.circle_admin(circle_id));
drop policy if exists "circle admins nickname" on public.group_members;
drop policy if exists "chore makers add" on public.tasks;
create policy "chore makers add" on public.tasks for insert to authenticated with check (private.can_add(group_id) and suggested_by is null);
drop policy if exists "chore makers edit" on public.tasks;
create policy "chore makers edit" on public.tasks for update to authenticated using (private.can_add(group_id)) with check (private.can_add(group_id));
drop policy if exists "circle admins remove logs" on public.task_done;
create policy "circle admins remove logs" on public.task_done for delete to authenticated using (private.boss(private.task_group(task_id)));
drop policy if exists "circle admins remove notes" on public.task_notes;
create policy "circle admins remove notes" on public.task_notes for delete to authenticated using (private.boss(private.task_group(task_id)));
drop policy if exists "circle admins hand back claims" on public.task_claims;
create policy "circle admins hand back claims" on public.task_claims for delete to authenticated using (private.boss(private.task_group(task_id)));
drop policy if exists "circle admins set rewards" on public.rewards;
create policy "circle admins set rewards" on public.rewards for all to authenticated using (private.boss(group_id)) with check (private.boss(group_id));
create or replace function public.decide_claim(c uuid, ok boolean) returns boolean
  language plpgsql security definer set search_path = public as $$
begin
  update reward_claims set status = case when ok then 'yes' else 'no' end, decided_at = now()
  where id = c and status = 'waiting' and private.boss(group_id);
  return found;
end $$;
revoke all on function public.decide_claim(uuid, boolean) from public, anon;
grant execute on function public.decide_claim(uuid, boolean) to authenticated;
-- turns: who a chore belongs to is the admins' to set (members can still claim one for today)
create or replace function private.assign_lock() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and new.assigned_to is distinct from old.assigned_to and not private.boss(new.group_id) and not private.own_group(new.group_id) then
    new.assigned_to := old.assigned_to; end if;
  return new;
end $$;
revoke all on function private.assign_lock() from public, anon, authenticated;
drop trigger if exists assign_lock on public.tasks;
create trigger assign_lock before update on public.tasks for each row execute function private.assign_lock();

-- a new chore list in a circle (admins; up to 10 per circle)
create or replace function public.make_list(c uuid, p_name text) returns uuid
  language plpgsql security definer set search_path = public as $$
declare g uuid; n text := left(trim(coalesce(p_name, '')), 40);
begin
  if not private.circle_admin(c) then raise exception 'not an admin' using errcode = '42501'; end if;
  if n = '' then raise exception 'name' using errcode = '22023'; end if;
  if (select count(*) from groups where circle_id = c) >= 10 then raise exception 'too many lists' using errcode = '54000'; end if;
  insert into groups (name, word, points, circle_id) values (n, 'chores', true, c) returning id into g;
  return g;
end $$;
-- roles: make someone an admin or not (not the lead), or let them add chores
create or replace function public.circle_role(c uuid, p uuid, p_admin boolean default null, p_add boolean default null) returns boolean
  language plpgsql security definer set search_path = public as $$
begin
  if not private.circle_admin(c) then return false; end if;
  if p_admin is not null and exists (select 1 from circles where id = c and owner = p) then return false; end if;
  update circle_members set admin = coalesce(p_admin, admin), can_add = coalesce(p_add, can_add) where circle_id = c and player_id = p;
  return found;
end $$;
-- hand the lead to another member: they become lead, you stay an admin
create or replace function public.circle_lead(c uuid, p uuid) returns boolean
  language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from circles where id = c and owner = auth.uid()) or p = auth.uid()
     or not exists (select 1 from circle_members where circle_id = c and player_id = p) then return false; end if;
  update circle_members set admin = true where circle_id = c and player_id in (p, auth.uid());
  update circles set owner = p where id = c;
  return true;
end $$;
revoke all on function public.make_list(uuid, text), public.circle_role(uuid, uuid, boolean, boolean), public.circle_lead(uuid, uuid) from public, anon;
grant execute on function public.make_list(uuid, text), public.circle_role(uuid, uuid, boolean, boolean), public.circle_lead(uuid, uuid) to authenticated;
-- admins add, approve and remove people. With "approve" on, a code makes a request that an admin approves or declines.
alter table public.circles add column if not exists approve boolean not null default false;
grant select (approve) on public.circles to authenticated;
create table if not exists public.circle_requests (
  circle_id uuid not null references public.circles(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade on update cascade,
  made_at timestamptz not null default now(),
  primary key (circle_id, player_id)
);
alter table public.circle_requests enable row level security;
revoke all on public.circle_requests from anon, authenticated;
grant select, delete on public.circle_requests to authenticated;
drop policy if exists "admins and the asker see requests" on public.circle_requests;
create policy "admins and the asker see requests" on public.circle_requests for select to authenticated using (player_id = auth.uid() or private.circle_admin(circle_id));
drop policy if exists "withdraw or decline" on public.circle_requests;
create policy "withdraw or decline" on public.circle_requests for delete to authenticated using (player_id = auth.uid() or private.circle_admin(circle_id));
create or replace function public.circle_set(c uuid, p_approve boolean) returns boolean
  language plpgsql security definer set search_path = public as $$
begin
  if not private.circle_admin(c) then return false; end if;
  update circles set approve = coalesce(p_approve, approve) where id = c; return found;
end $$;
create or replace function public.circle_decide(c uuid, p uuid, ok boolean) returns boolean
  language plpgsql security definer set search_path = public as $$
begin
  if not private.circle_admin(c) or not exists (select 1 from circle_requests where circle_id = c and player_id = p) then return false; end if;
  delete from circle_requests where circle_id = c and player_id = p;
  if ok then
    if (select count(*) from circle_members where circle_id = c) >= 50 or (select count(*) from circle_members where player_id = p) >= 20 then return false; end if;
    insert into circle_members (circle_id, player_id) values (c, p) on conflict do nothing;
  end if;
  return true;
end $$;
-- add someone straight in by their exact player name (no browsing of the player list)
create or replace function public.circle_add(c uuid, p_name text) returns json
  language plpgsql security definer set search_path = public as $$
declare p uuid;
begin
  if not private.circle_admin(c) then return json_build_object('ok', false, 'why', 'admin'); end if;
  select id into p from players where lower(name) = lower(trim(coalesce(p_name, ''))) limit 1;
  if p is null then return json_build_object('ok', false, 'why', 'name'); end if;
  if exists (select 1 from circle_members where circle_id = c and player_id = p) then return json_build_object('ok', false, 'why', 'in'); end if;
  if (select count(*) from circle_members where circle_id = c) >= 50 then return json_build_object('ok', false, 'why', 'full'); end if;
  if (select count(*) from circle_members where player_id = p) >= 20 then return json_build_object('ok', false, 'why', 'many'); end if;
  insert into circle_members (circle_id, player_id) values (c, p);
  delete from circle_requests where circle_id = c and player_id = p;
  return json_build_object('ok', true, 'id', p);
end $$;
revoke all on function public.circle_set(uuid, boolean), public.circle_decide(uuid, uuid, boolean), public.circle_add(uuid, text) from public, anon;
grant execute on function public.circle_set(uuid, boolean), public.circle_decide(uuid, uuid, boolean), public.circle_add(uuid, text) to authenticated;
-- joining with a code: straight in, or a request when the circle asks for approval
create or replace function public.join_group(p_code text) returns json
  language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); g uuid; c text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if me is null or not exists (select 1 from players where id = me) then return json_build_object('ok', false, 'why', 'player'); end if;
  if exists (select 1 from private.join_tries where player_id = me and fails >= 10 and since > now() - interval '1 hour') then
    return json_build_object('ok', false, 'why', 'locked'); end if;
  select group_id into g from group_invites where code = c and made_at > now() - interval '14 days';
  if g is null then
    select id into g from circles where code = c and code_at > now() - interval '30 days';
    if g is not null then
      delete from private.join_tries where player_id = me;
      if exists (select 1 from circle_members where circle_id = g and player_id = me) then
        return json_build_object('ok', true, 'circle', g, 'name', (select name from circles where id = g)); end if;
      if (select count(*) from circle_members where circle_id = g) >= 50 then return json_build_object('ok', false, 'why', 'full'); end if;
      if (select count(*) from circle_members where player_id = me) >= 20 then return json_build_object('ok', false, 'why', 'many'); end if;
      if (select approve from circles where id = g) then
        insert into circle_requests (circle_id, player_id) values (g, me) on conflict do nothing;
        return json_build_object('ok', true, 'pending', true, 'name', (select name from circles where id = g));
      end if;
      insert into circle_members (circle_id, player_id) values (g, me) on conflict do nothing;
      return json_build_object('ok', true, 'circle', g, 'name', (select name from circles where id = g));
    end if;
  end if;
  if g is null then
    insert into private.join_tries as j (player_id, fails, since) values (me, 1, now())
      on conflict (player_id) do update set
        fails = case when j.since > now() - interval '1 hour' then j.fails + 1 else 1 end,
        since = case when j.since > now() - interval '1 hour' then j.since else now() end;
    return json_build_object('ok', false, 'why', 'code');
  end if;
  insert into group_members (group_id, player_id) values (g, me) on conflict do nothing;
  delete from private.join_tries where player_id = me;
  return json_build_object('ok', true, 'group', g, 'name', (select name from groups where id = g));
end $$;
revoke all on function public.join_group(text) from public, anon;
grant execute on function public.join_group(text) to authenticated;
-- admins rename the circle, share its code and remove members (never the lead); the lead deletes it
drop policy if exists "the organiser renames" on public.circles;
create policy "the organiser renames" on public.circles for update to authenticated using (private.circle_admin(id)) with check (private.circle_admin(id));
drop policy if exists "leave or remove" on public.circle_members;
create policy "leave or remove" on public.circle_members for delete to authenticated using (
  not exists (select 1 from public.circles c where c.id = circle_id and c.owner = player_id)
  and (player_id = auth.uid() or private.circle_admin(circle_id)));
create or replace function public.circle_code(c uuid, fresh boolean default false) returns text
  language plpgsql security definer set search_path = public as $$
declare k text; tries int := 0;
begin
  if not private.circle_admin(c) then return null; end if;
  select code into k from circles where id = c and code is not null and code_at > now() - interval '30 days';
  if k is not null and not fresh then return k; end if;
  loop
    k := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6));
    exit when not exists (select 1 from circles where code = k) and not exists (select 1 from group_invites where code = k);
    tries := tries + 1; if tries > 20 then raise exception 'no code'; end if;
  end loop;
  update circles set code = k, code_at = now() where id = c;
  return k;
end $$;
-- a reward claim goes to the circle's admins' phones too
create or replace function private.claim_due() returns jsonb
  language plpgsql security definer set search_path = public as $$
declare a jsonb; b jsonb;
begin
  with fresh as (update reward_claims set pushed = true where not pushed and made_at > now() - interval '1 day' and status = 'waiting'
                 returning id, group_id, player_id, name, cost)
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth,
           'title', 'Reward claimed',
           'body', coalesce(nullif(gm.nickname, ''), p.name) || ' would like “' || f.name || '” (' || f.cost || ' points) · ' || g.name,
           'tag', 'claim-' || f.id)), '[]'::jsonb) into a
  from fresh f join groups g on g.id = f.group_id join players p on p.id = f.player_id
  left join group_members gm on gm.group_id = f.group_id and gm.player_id = f.player_id
  join push_subs s on s.player_id in (select id from admins
                                       union select cm.player_id from circle_members cm join circles c on c.id = cm.circle_id
                                             where c.id = g.circle_id and (cm.admin or c.owner = cm.player_id));
  with fresh as (update reward_claims set told = true where not told and status <> 'waiting' and decided_at > now() - interval '1 day'
                 returning id, player_id, name, status)
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth,
           'title', case when f.status = 'yes' then 'Reward approved' else 'Reward declined' end,
           'body', case when f.status = 'yes' then '“' || f.name || '” is yours. Enjoy!' else '“' || f.name || '”: not this time. Your points are back.' end,
           'tag', 'claim-' || f.id)), '[]'::jsonb) into b
  from fresh f join push_subs s on s.player_id = f.player_id;
  return a || b;
end $$;
revoke all on function private.claim_due() from public, anon, authenticated;

-- ── Choose your own name; the admin can rename (v113) ───────────────────────
-- Players may already rename themselves (update own player). The site admin renames anyone, name only.
create or replace function public.admin_rename(p uuid, p_name text) returns json
  language plpgsql security definer set search_path = public as $$
declare n text := trim(coalesce(p_name, ''));
begin
  if not private.is_admin() then return json_build_object('ok', false, 'why', 'admin'); end if;
  if n !~ '^[A-Z][a-z]{2,11} [A-Z][a-z]{2,11}$' then return json_build_object('ok', false, 'why', 'format'); end if;
  if exists (select 1 from players where lower(name) = lower(n) and id <> p) then return json_build_object('ok', false, 'why', 'taken'); end if;
  update players set name = n where id = p;
  if not found then return json_build_object('ok', false, 'why', 'gone'); end if;
  return json_build_object('ok', true);
end $$;
revoke all on function public.admin_rename(uuid, text) from public, anon;
grant execute on function public.admin_rename(uuid, text) to authenticated;

-- ── Make yourself admin ───────────────────────────────────────────────
-- Open Fivefold on your phone, pick your player name, then run this
-- with your player name in place of 'Your Player Name':
--
-- insert into public.admins (id) select id from public.players where lower(name) = lower('Your Player Name') on conflict do nothing;
