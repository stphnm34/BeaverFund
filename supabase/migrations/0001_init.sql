-- BeaverFi cloud database. Run once in Supabase: SQL Editor → paste → Run.
--
-- Who can see what is enforced here (row level security), not just in the app:
--   * admin:   reads and writes every fund record and every login profile.
--   * client:  reads the fund through client_snapshot(), with other people's
--              names and ids hidden; can send and cancel their own requests.
--   * everyone: their own personal savings and loans, which nobody else sees.
-- Logins are created, reset and deleted by the `accounts` Edge Function.

-- ------------------------------------------------------------------ profiles

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9._-]{3,24}$'),
  name text not null,
  role text not null check (role in ('admin', 'client')),
  -- Client accounts: the fund member this login belongs to.
  member_id text,
  -- The password was set by someone else; the user must pick their own.
  must_change_password boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.my_member_id()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select member_id from public.profiles where id = auth.uid();
$$;

create policy "read own profile, admin reads all" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());

-- Only the admin edits profiles (name, member link). Creating and deleting
-- logins goes through the Edge Function, which uses the service key.
create policy "admin updates profiles" on public.profiles
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Called right after the user sets their own password.
create or replace function public.password_changed()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles set must_change_password = false where id = auth.uid();
$$;

-- ------------------------------------------------------------------ the fund

create table public.fund_settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Members, deposits, loans, payments and requests, each stored as the app's
-- own JSON shape (see src/lib/types.ts).
create table public.fund_records (
  collection text not null check (collection in ('members', 'deposits', 'loans', 'payments', 'requests')),
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);

alter table public.fund_settings enable row level security;
alter table public.fund_records enable row level security;

create policy "signed-in users read settings" on public.fund_settings
  for select to authenticated using (true);
create policy "admin writes settings" on public.fund_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Clients don't read fund_records directly: they use client_snapshot().
create policy "admin manages records" on public.fund_records
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- A client may send a new pending request for their own member...
create policy "client sends own request" on public.fund_records
  for insert to authenticated
  with check (
    collection = 'requests'
    and data ->> 'accountId' = auth.uid()::text
    and data ->> 'memberId' = public.my_member_id()
    and data ->> 'status' = 'pending'
  );

-- ...and cancel it while it is still waiting.
create policy "client cancels own pending request" on public.fund_records
  for delete to authenticated
  using (
    collection = 'requests'
    and data ->> 'accountId' = auth.uid()::text
    and data ->> 'status' = 'pending'
  );

-- The fund as a client may see it. Totals stay correct, but other people
-- are anonymous: their member ids become 'other', non-member borrowers lose
-- their names unless this client is their co-maker, and only this client's
-- own member row and requests are included.
create or replace function public.client_snapshot()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me text := public.my_member_id();
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  return jsonb_build_object(
    'settings', (select data from public.fund_settings where id = 1),
    'members', coalesce((
      select jsonb_agg(data) from public.fund_records
      where collection = 'members' and id = me), '[]'::jsonb),
    'deposits', coalesce((
      select jsonb_agg(case when data ->> 'memberId' = me then data
                            else data || '{"memberId": "other", "note": ""}'::jsonb end)
      from public.fund_records where collection = 'deposits'), '[]'::jsonb),
    'loans', coalesce((
      select jsonb_agg(case
        when data -> 'borrower' ->> 'kind' = 'member' then
          case when data -> 'borrower' ->> 'memberId' = me then data
               else data || '{"borrower": {"kind": "member", "memberId": "other"}, "note": ""}'::jsonb end
        when data -> 'borrower' ->> 'comakerId' = me then
          jsonb_set(data, '{borrower,phone}', '""'::jsonb)
        else data || '{"borrower": {"kind": "outsider", "name": "", "phone": "", "comakerId": "other"}, "note": ""}'::jsonb
      end)
      from public.fund_records where collection = 'loans'), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(data || '{"note": ""}'::jsonb)
      from public.fund_records where collection = 'payments'), '[]'::jsonb),
    'requests', coalesce((
      select jsonb_agg(data) from public.fund_records
      where collection = 'requests' and data ->> 'accountId' = auth.uid()::text), '[]'::jsonb)
  );
end;
$$;

-- ------------------------------------------------------------------ personal

-- Each user's own savings, loans, repayments and goal. Owner only.
create table public.personal_records (
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  list text not null check (list in ('savings', 'loans', 'repayments', 'goal')),
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (owner, list, id)
);

alter table public.personal_records enable row level security;

create policy "owner only" on public.personal_records
  for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

-- ------------------------------------------------------------------ live updates

-- One counter that goes up on every fund change. Every signed-in app listens
-- to it and reloads, so clients get updates without reading other records.
create table public.fund_version (
  id int primary key default 1 check (id = 1),
  version bigint not null default 0,
  changed_at timestamptz not null default now()
);
insert into public.fund_version (id) values (1);

alter table public.fund_version enable row level security;
create policy "signed-in users read version" on public.fund_version
  for select to authenticated using (true);

create or replace function public.bump_fund_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.fund_version set version = version + 1, changed_at = now() where id = 1;
  return null;
end;
$$;

create trigger bump_on_records after insert or update or delete on public.fund_records
  for each statement execute function public.bump_fund_version();
create trigger bump_on_settings after insert or update or delete on public.fund_settings
  for each statement execute function public.bump_fund_version();
create trigger bump_on_profiles after insert or update or delete on public.profiles
  for each statement execute function public.bump_fund_version();

alter publication supabase_realtime add table public.fund_version;

-- ------------------------------------------------------------------ grants

revoke all on function public.client_snapshot() from public, anon;
revoke all on function public.password_changed() from public, anon;
grant execute on function public.client_snapshot() to authenticated;
grant execute on function public.password_changed() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.my_member_id() to authenticated;

-- Table access for signed-in users (row level security above still decides which rows).
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.fund_settings to authenticated;
grant select, insert, update, delete on public.fund_records to authenticated;
grant select, insert, update, delete on public.personal_records to authenticated;
grant select on public.fund_version to authenticated;
