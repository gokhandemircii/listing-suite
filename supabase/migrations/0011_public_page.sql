-- Anonymous read for the single-property page (/p/[slug]).
--
-- Section 5 describes this as "listings only where status = 'active'". A16.4
-- says a sold listing keeps its page — it gets a noindex and a band across the
-- top, and is never deleted, so inbound links do not break. Those two cannot
-- both be implemented literally, and taken literally the first also means a
-- page vanishes while a sale is going through and reappears once it completes,
-- which is worse than either rule intends.
--
-- The rule that satisfies both: a listing is public once it has been
-- published, and stays public. Only 'draft' is private, because a draft was
-- never published. CLAUDE.md section 5 has been corrected to say this.

create or replace function public.listing_is_public(p_listing_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.listings l
    where l.id = p_listing_id
      and l.status <> 'draft'
  );
$$;

comment on function public.listing_is_public is
  'One definition of "published", used by every anon policy so they cannot drift apart.';

revoke all on function public.listing_is_public(uuid) from public;
grant execute on function public.listing_is_public(uuid) to anon, authenticated;

-- Listings ---------------------------------------------------------------------

create policy "Anyone can read a published listing"
  on public.listings for select to anon
  using (status <> 'draft');

grant select on table public.listings to anon;

-- Photos -----------------------------------------------------------------------

create policy "Anyone can read photos of a published listing"
  on public.listing_photos for select to anon
  using (public.listing_is_public(listing_id));

grant select on table public.listing_photos to anon;

-- The page's copy ---------------------------------------------------------------

-- Only the property page's own text. The listing description, the captions,
-- the reel script and the email are the agent's working material and are not
-- published by us.
create policy "Anyone can read the page copy of a published listing"
  on public.assets for select to anon
  using (type = 'landing_page' and public.listing_is_public(listing_id));

grant select on table public.assets to anon;

-- The disclosure block ----------------------------------------------------------

-- K7 requires the block under every output, and the property page is an
-- output. The block exists to be published — it is the agency name, licence
-- number and required statements — so anon reads it, but only for an agent who
-- actually has a published listing.
create policy "Anyone can read the disclosure of a published agent"
  on public.agent_disclosures for select to anon
  using (
    exists (
      select 1 from public.listings l
      where l.agent_id = agent_id and l.status <> 'draft'
    )
  );

grant select on table public.agent_disclosures to anon;

-- Photo storage -----------------------------------------------------------------

-- The bucket stays private. Objects are addressed as
-- '<agent_id>/<listing_id>/<random>.jpg', so the second path segment is the
-- listing, and that is what decides whether anon may read the object. The page
-- serves them through signed URLs minted server-side.
create policy "Anyone can read photos stored for a published listing"
  on storage.objects for select to anon
  using (
    bucket_id = 'listing-photos'
    and public.listing_is_public(((storage.foldername(name))[2])::uuid)
  );

-- Deliberately absent for anon: brand_kits, agents, feature_catalog,
-- listing_features, standards_reviews, standards_findings, subscriptions.
-- The page needs none of them, and the standards records are nobody's business
-- but the agent's (section 6.3).
