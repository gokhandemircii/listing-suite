-- Agent profile: one row per auth user.
--
-- Privileges are written out by hand on purpose. The project has "expose new
-- tables automatically" turned off, so a table starts unreachable and only the
-- verbs listed here become possible. That is the second layer under K4: an RLS
-- policy can be forgotten, a privilege that was never granted cannot be.

create table public.agents (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (length(trim(full_name)) > 0),

  -- ISO 3166-1 alpha-2. Constrained here so no code path can write "USA",
  -- "usa" or "us" and quietly fork the disclosure template lookup (K7).
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),

  unit_preference text not null default 'metric'
    check (unit_preference in ('metric', 'imperial')),

  -- ISO 4217. Never assume two minor-unit digits — JPY has 0, KWD has 3.
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),

  -- E.164, optional.
  phone text check (phone is null or phone ~ '^\+[1-9]\d{1,14}$'),

  -- Portals cap listing copy at different lengths; 1000 is a middle default.
  default_description_limit integer not null default 1000
    check (default_description_limit between 250 and 4000),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.agents is
  'Agent profile. country_code is the agent''s own market and only seeds form defaults — the writing standard always runs against the property''s country (section 6.2).';

-- Automatic RLS already enables this; stated anyway so the migration is
-- self-contained and does not depend on a project setting staying on.
alter table public.agents enable row level security;

-- auth.uid() is wrapped in a subselect so Postgres evaluates it once per query
-- instead of once per row.
create policy "Agents can read their own profile"
  on public.agents for select to authenticated
  using ((select auth.uid()) = id);

create policy "Agents can create their own profile"
  on public.agents for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "Agents can update their own profile"
  on public.agents for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- No delete policy and no delete privilege: an agent row disappears only when
-- the auth user does, through the cascade above.

-- `revoke all` first clears the Dxtm residue (TRUNCATE, REFERENCES, TRIGGER,
-- MAINTAIN) that Supabase leaves on new tables, so the grant below is the
-- complete list of what these roles can do, not an addition to something.
revoke all on table public.agents from anon, authenticated;
grant select, insert, update on table public.agents to authenticated;

-- anon gets nothing here. The public listing page never reads agent profiles.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger agents_set_updated_at
  before update on public.agents
  for each row execute function public.set_updated_at();
