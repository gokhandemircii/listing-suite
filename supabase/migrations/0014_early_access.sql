-- Closed beta (section 11, phase 4).
--
-- Two halves. An invite code is needed to create an account, so the beta stays
-- the size it was meant to be. Anyone turned away can leave an address, so
-- being early is not a dead end.

create table public.invite_codes (
  -- Long enough that guessing is not a strategy. The redeem function is
  -- callable by anyone with the signup page open, and there is no rate limit
  -- in front of it, so the code space is the whole defence: 36^12 is a number
  -- nobody is walking through.
  code text primary key check (code ~ '^[A-Z0-9-]{12,32}$'),

  /** Who it went to, in the founder's own words. Never shown to anyone. */
  note text,

  max_uses integer not null default 1 check (max_uses >= 1),
  uses integer not null default 0 check (uses >= 0),
  expires_at timestamptz,
  created_at timestamptz not null default now(),

  constraint invite_codes_not_overused check (uses <= max_uses)
);

comment on table public.invite_codes is
  'Rows are created by hand in the SQL editor. No role but the owner can read, write or list them.';

alter table public.invite_codes enable row level security;

-- No policies at all. Not for anon, not for authenticated. The only way to
-- touch this table is the two functions below, which return a boolean and
-- nothing else — the table is never exposed, so a code cannot be listed,
-- guessed at by enumeration, or read back after it is used.
revoke all on table public.invite_codes from anon, authenticated;

/**
 * Is this code usable right now? Read only.
 *
 * SECURITY DEFINER because anon has no access to the table and should not.
 * The surface is deliberately tiny: one text argument, one boolean back, no
 * dynamic SQL, no search_path to hijack. It tells a caller nothing they could
 * not learn by pressing the button.
 */
create or replace function public.invite_code_is_valid(p_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.invite_codes c
    where c.code = upper(trim(p_code))
      and c.uses < c.max_uses
      and (c.expires_at is null or c.expires_at > now())
  );
$$;

/**
 * Spends one use, atomically, and says whether it managed to.
 *
 * Called after the account is created, never before: a code spent on a signup
 * that then failed is a code the person cannot use again, and they would have
 * no way to tell us.
 */
create or replace function public.redeem_invite_code(p_code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_redeemed boolean;
begin
  update public.invite_codes
     set uses = uses + 1
   where code = upper(trim(p_code))
     and uses < max_uses
     and (expires_at is null or expires_at > now())
  returning true into v_redeemed;

  return coalesce(v_redeemed, false);
end;
$$;

revoke all on function public.invite_code_is_valid(text) from public;
revoke all on function public.redeem_invite_code(text) from public;
grant execute on function public.invite_code_is_valid(text) to anon, authenticated;
grant execute on function public.redeem_invite_code(text) to anon, authenticated;

-- Waitlist -----------------------------------------------------------------------

create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  -- Optional, and useful: it says which markets are asking.
  country_code text check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  note text check (note is null or length(note) <= 500),
  created_at timestamptz not null default now()
);

comment on table public.waitlist is
  'Insert only for anon. Nobody but the owner can read it, so an address on the list cannot be confirmed by anyone else.';

alter table public.waitlist enable row level security;

-- Insert, and nothing else. No SELECT policy, so the form cannot be turned
-- into a way of asking whether a particular address is already on the list.
create policy "Anyone can join the waitlist"
  on public.waitlist for insert to anon, authenticated
  with check (true);

revoke all on table public.waitlist from anon, authenticated;
grant insert on table public.waitlist to anon, authenticated;
