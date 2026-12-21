-- Rankora database schema for Supabase.
-- Run once in Supabase → SQL Editor → New query → paste → Run. Safe to re-run.
--
-- What it creates:
--   profiles    one row per user: name, plan, billing, trial end (set automatically on signup)
--   usage       daily usage counters per feature (only the server can change them)
--   workspaces  each user's saved audits, keywords, drafts, tasks and rank tracking (synced live)
--   invoices    test-mode checkout receipts
-- Row Level Security: users can read only their own rows. Plans, trials and usage can only be
-- changed by the Rankora server (service role), never from the browser.

-- ---------- profiles ----------
create table if not exists public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  email          text,
  full_name      text not null default '',
  plan           text not null default 'free' check (plan in ('free', 'pro', 'agency')),
  billing        text check (billing in ('monthly', 'yearly')),
  plan_since     timestamptz,
  trial_ends_at  timestamptz not null default (now() + interval '3 days'),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

alter table public.profiles enable row level security;
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
-- Browsers may change only their display name; plan, billing and trial are server-only.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;

-- Create the profile (and start the 3-day trial) whenever someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Users who signed up before this script ran get a profile too (their trial starts from signup).
insert into public.profiles (id, email, full_name, trial_ends_at, created_at)
select u.id, u.email, coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', ''),
       u.created_at + interval '3 days', u.created_at
from auth.users u
on conflict (id) do nothing;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end;
$$;
drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

-- ---------- usage ----------
create table if not exists public.usage (
  user_id  uuid not null references auth.users (id) on delete cascade,
  day      date not null,
  feature  text not null,
  count    integer not null default 0 check (count >= 0),
  primary key (user_id, day, feature)
);

-- Allowed features (re-running this script updates the list, e.g. after 'ai' was added).
alter table public.usage drop constraint if exists usage_feature_check;
alter table public.usage add constraint usage_feature_check check (feature in ('audits', 'keywords', 'pagespeed', 'ranks', 'ai'));

alter table public.usage enable row level security;
drop policy if exists "Users read own usage" on public.usage;
create policy "Users read own usage" on public.usage for select to authenticated using ((select auth.uid()) = user_id);
revoke insert, update, delete on public.usage from anon, authenticated;
grant select on public.usage to authenticated;

-- Atomically use one unit of a feature for today (UTC). Returns the new count, or -1 when the limit is reached.
create or replace function public.consume_usage(p_user uuid, p_feature text, p_limit integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'utc')::date;
  v_count integer;
begin
  if p_limit <= 0 then return -1; end if;
  insert into public.usage as u (user_id, day, feature, count)
  values (p_user, v_day, p_feature, 1)
  on conflict (user_id, day, feature) do update set count = u.count + 1
    where u.count < p_limit
  returning u.count into v_count;
  return coalesce(v_count, -1);
end;
$$;

-- Give a unit back when the work failed (e.g. the site didn't respond).
create or replace function public.refund_usage(p_user uuid, p_feature text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.usage set count = greatest(count - 1, 0)
  where user_id = p_user and feature = p_feature and day = (now() at time zone 'utc')::date;
$$;

revoke execute on function public.consume_usage(uuid, text, integer) from public, anon, authenticated;
revoke execute on function public.refund_usage(uuid, text) from public, anon, authenticated;
grant execute on function public.consume_usage(uuid, text, integer) to service_role;
grant execute on function public.refund_usage(uuid, text) to service_role;

-- ---------- workspaces ----------
create table if not exists public.workspaces (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  rev         text,
  updated_at  timestamptz not null default now()
);

alter table public.workspaces enable row level security;
drop policy if exists "Users manage own workspace" on public.workspaces;
create policy "Users manage own workspace" on public.workspaces for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update on public.workspaces to authenticated;
drop trigger if exists workspaces_touch on public.workspaces;
create trigger workspaces_touch before update on public.workspaces for each row execute function public.touch_updated_at();

-- ---------- invoices ----------
create table if not exists public.invoices (
  id          text primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  plan        text not null check (plan in ('pro', 'agency')),
  billing     text not null check (billing in ('monthly', 'yearly')),
  amount      numeric(10, 2) not null,
  brand       text,
  last4       text,
  test_mode   boolean not null default true,
  created_at  timestamptz not null default now()
);
create index if not exists invoices_user_idx on public.invoices (user_id, created_at desc);

alter table public.invoices enable row level security;
drop policy if exists "Users read own invoices" on public.invoices;
create policy "Users read own invoices" on public.invoices for select to authenticated using ((select auth.uid()) = user_id);
revoke insert, update, delete on public.invoices from anon, authenticated;
grant select on public.invoices to authenticated;

-- ---------- access for the Rankora server (service role) ----------
grant usage on schema public to service_role, authenticated;
grant all on public.profiles, public.usage, public.workspaces, public.invoices to service_role;

-- ---------- live updates (Supabase Realtime) ----------
do $$
declare t text;
begin
  foreach t in array array['profiles', 'usage', 'workspaces', 'invoices'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;
