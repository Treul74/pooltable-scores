-- Pool Tablescore (Supabase) — user-owned data with RLS
-- Copy/paste into Supabase SQL Editor and run once.

-- Extensions
create extension if not exists pgcrypto;

-- Generic updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- ACTIVE MATCH (singleton per user)
-- Stores the full ActiveMatchDTO for resume/autosave.
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.active_matches (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  schema_version int not null default 1,
  match_id text not null,
  timestamp_ms bigint not null,
  dto jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_active_matches_updated_at on public.active_matches;
create trigger trg_active_matches_updated_at
before update on public.active_matches
for each row execute function public.set_updated_at();

create index if not exists idx_active_matches_user_id on public.active_matches(user_id);

alter table public.active_matches enable row level security;

drop policy if exists "active_matches_select_own" on public.active_matches;
create policy "active_matches_select_own"
on public.active_matches
for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "active_matches_insert_own" on public.active_matches;
create policy "active_matches_insert_own"
on public.active_matches
for insert
to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "active_matches_update_own" on public.active_matches;
create policy "active_matches_update_own"
on public.active_matches
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "active_matches_delete_own" on public.active_matches;
create policy "active_matches_delete_own"
on public.active_matches
for delete
to authenticated
using (user_id = (select auth.uid()));

-- ─────────────────────────────────────────────────────────────────────────────
-- MATCH ARCHIVE (many per user)
-- One row per archived match; logs/standings stored as jsonb.
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  match_id text not null,
  schema_version int not null default 1,
  timestamp_ms bigint not null,
  winner_id text not null,
  victory_method text not null,
  ball_start int not null,
  ball_end int not null,
  final_standings jsonb not null,
  logs jsonb not null,
  synced boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, match_id)
);

drop trigger if exists trg_matches_updated_at on public.matches;
create trigger trg_matches_updated_at
before update on public.matches
for each row execute function public.set_updated_at();

create index if not exists idx_matches_user_id on public.matches(user_id);
create index if not exists idx_matches_timestamp_ms on public.matches(timestamp_ms desc);

alter table public.matches enable row level security;

drop policy if exists "matches_select_own" on public.matches;
create policy "matches_select_own"
on public.matches
for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "matches_insert_own" on public.matches;
create policy "matches_insert_own"
on public.matches
for insert
to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "matches_update_own" on public.matches;
create policy "matches_update_own"
on public.matches
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "matches_delete_own" on public.matches;
create policy "matches_delete_own"
on public.matches
for delete
to authenticated
using (user_id = (select auth.uid()));

-- ─────────────────────────────────────────────────────────────────────────────
-- PLAYER PROFILES (many per user)
-- Persisted so token settlements survive across devices.
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.player_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  profile_id text not null,
  name text not null,
  lifetime_wins int not null default 0,
  lifetime_points int not null default 0,
  total_games_played int not null default 0,
  token_balance int not null default 0,
  total_races int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, profile_id)
);

drop trigger if exists trg_player_profiles_updated_at on public.player_profiles;
create trigger trg_player_profiles_updated_at
before update on public.player_profiles
for each row execute function public.set_updated_at();

create index if not exists idx_player_profiles_user_id on public.player_profiles(user_id);

alter table public.player_profiles enable row level security;

drop policy if exists "player_profiles_select_own" on public.player_profiles;
create policy "player_profiles_select_own"
on public.player_profiles
for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "player_profiles_insert_own" on public.player_profiles;
create policy "player_profiles_insert_own"
on public.player_profiles
for insert
to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "player_profiles_update_own" on public.player_profiles;
create policy "player_profiles_update_own"
on public.player_profiles
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "player_profiles_delete_own" on public.player_profiles;
create policy "player_profiles_delete_own"
on public.player_profiles
for delete
to authenticated
using (user_id = (select auth.uid()));

-- ─────────────────────────────────────────────────────────────────────────────
-- GAME SETTINGS (singleton per user)
-- Mirrors contexts/GameSettingsContext.tsx
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.game_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  confirm_penalties boolean not null default true,
  manual_player_selection boolean not null default false,
  auto_resume_unfinished_match boolean not null default true,
  last_setup jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_game_settings_updated_at on public.game_settings;
create trigger trg_game_settings_updated_at
before update on public.game_settings
for each row execute function public.set_updated_at();

alter table public.game_settings enable row level security;

drop policy if exists "game_settings_select_own" on public.game_settings;
create policy "game_settings_select_own"
on public.game_settings
for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "game_settings_insert_own" on public.game_settings;
create policy "game_settings_insert_own"
on public.game_settings
for insert
to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "game_settings_update_own" on public.game_settings;
create policy "game_settings_update_own"
on public.game_settings
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "game_settings_delete_own" on public.game_settings;
create policy "game_settings_delete_own"
on public.game_settings
for delete
to authenticated
using (user_id = (select auth.uid()));

-- ─────────────────────────────────────────────────────────────────────────────
-- APP META (singleton per user)
-- Stores sync queue + markers.
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.app_meta (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  schema_version int not null default 1,
  last_synced_at_ms bigint,
  sync_queue jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_app_meta_updated_at on public.app_meta;
create trigger trg_app_meta_updated_at
before update on public.app_meta
for each row execute function public.set_updated_at();

alter table public.app_meta enable row level security;

drop policy if exists "app_meta_select_own" on public.app_meta;
create policy "app_meta_select_own"
on public.app_meta
for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "app_meta_insert_own" on public.app_meta;
create policy "app_meta_insert_own"
on public.app_meta
for insert
to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "app_meta_update_own" on public.app_meta;
create policy "app_meta_update_own"
on public.app_meta
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "app_meta_delete_own" on public.app_meta;
create policy "app_meta_delete_own"
on public.app_meta
for delete
to authenticated
using (user_id = (select auth.uid()));

-- ─────────────────────────────────────────────────────────────────────────────
-- USER PROFILES (singleton per user)
-- Stores avatar_path in Supabase Storage (private bucket: app-files).
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.user_profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  avatar_path text,
  email text unique,
  name text,
  phone text,
  username text,
  role text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_user_profiles_updated_at on public.user_profiles;
create trigger trg_user_profiles_updated_at
before update on public.user_profiles
for each row execute function public.set_updated_at();

alter table public.user_profiles enable row level security;

drop policy if exists "user_profiles_select_own" on public.user_profiles;
create policy "user_profiles_select_own"
on public.user_profiles
for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "user_profiles_insert_own" on public.user_profiles;
create policy "user_profiles_insert_own"
on public.user_profiles
for insert
to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "user_profiles_update_own" on public.user_profiles;
create policy "user_profiles_update_own"
on public.user_profiles
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "user_profiles_delete_own" on public.user_profiles;
create policy "user_profiles_delete_own"
on public.user_profiles
for delete
to authenticated
using (user_id = (select auth.uid()));

-- Auto-create the profile row when a user signs up. This runs server-side, so it
-- also works when email confirmation is on and the client has no session yet.
-- Lives in a non-exposed schema so it can't be called through the Data API.
create schema if not exists private;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_profiles (user_id, email, name)
  values (
    new.id,
    lower(new.email),
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), '')
  )
  on conflict do nothing;
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();

-- ─────────────────────────────────────────────────────────────────────────────
-- DATA API ACCESS
-- New projects may not expose tables automatically. Signed-in users get access
-- (rows still limited by the RLS policies above); signed-out clients get none.
-- ─────────────────────────────────────────────────────────────────────────────
grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on table
  public.active_matches,
  public.matches,
  public.player_profiles,
  public.game_settings,
  public.app_meta,
  public.user_profiles
to authenticated;

revoke all on table
  public.active_matches,
  public.matches,
  public.player_profiles,
  public.game_settings,
  public.app_meta,
  public.user_profiles
from anon;

-- ─────────────────────────────────────────────────────────────────────────────
-- STORAGE: private "app-files" bucket (avatars at <user_id>/avatars/profile.jpg)
-- Each user can only read/write objects under their own <user_id>/ folder.
-- Upsert needs select + insert + update.
-- ─────────────────────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'app-files',
  'app-files',
  false,
  5242880, -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "app_files_select_own" on storage.objects;
create policy "app_files_select_own"
on storage.objects
for select
to authenticated
using (bucket_id = 'app-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "app_files_insert_own" on storage.objects;
create policy "app_files_insert_own"
on storage.objects
for insert
to authenticated
with check (bucket_id = 'app-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "app_files_update_own" on storage.objects;
create policy "app_files_update_own"
on storage.objects
for update
to authenticated
using (bucket_id = 'app-files' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'app-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "app_files_delete_own" on storage.objects;
create policy "app_files_delete_own"
on storage.objects
for delete
to authenticated
using (bucket_id = 'app-files' and (storage.foldername(name))[1] = (select auth.uid())::text);


-- ─────────────────────────────────────────────────────────────────────────────
-- ACCOUNT DELETION (Google Play: users must be able to delete their account in-app)
-- Deletes the caller's auth user; every public table cascades from auth.users.
-- The app removes the avatar from Storage first (Storage files can't be deleted via SQL).
-- SECURITY DEFINER is required to delete from auth.users; it only ever deletes
-- auth.uid(), and only signed-in users can execute it.
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
