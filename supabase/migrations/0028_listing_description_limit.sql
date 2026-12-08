-- Section 7.2 has promised this since the first migration: the agent's
-- default description length "can be overridden per listing on the generation
-- screen". The default has existed on `agents` all along; the override never
-- did, so a 2000-character Hepsiemlak listing and a 750-character short one
-- were both written to whatever single number the account held.
--
-- Null means "use the agent's default". It is not the same as storing the
-- default here: a listing that has never been given its own limit must follow
-- the account when the account changes, and a listing that has been given one
-- must not.
--
-- The bounds match lib/listings/portals.ts. Below 300 there is no description
-- to write; above 4000 no portal is asking for one.

alter table public.listings
  add column description_limit integer
    check (
      description_limit is null
      or (description_limit between 300 and 4000)
    );

comment on column public.listings.description_limit is
  'Per-listing override for the listing_description character limit (section 7.2). Null means agents.default_description_limit applies.';
