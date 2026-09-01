-- The public page has to show areas in the same unit as the copy printed on it.
--
-- Without this it guessed from the country, and a metric agent listing in the
-- United Kingdom got "160 m²" in the generated text beside "1,722 sq ft" in the
-- spec boxes — the same property measured two ways on one page. The unit an
-- agent chose is the only right answer, because it is the one every other
-- output already used.
--
-- Granted at COLUMN level. anon can read unit_preference and nothing else on
-- this table: not the name, not the phone number, not the description limit.
-- A row policy alone would have exposed the whole row.

create policy "Anyone can read the unit preference of a published agent"
  on public.agents for select to anon
  using (
    exists (
      select 1 from public.listings l
      where l.agent_id = id and l.status <> 'draft'
    )
  );

revoke all on table public.agents from anon;
grant select (unit_preference) on table public.agents to anon;
