-- Two anon policies compared a column with itself. Found in the pre-launch audit.
--
-- Inside the EXISTS subquery an unqualified column name binds to the nearest
-- table that has it — the subquery's own `listings l` — not the table the
-- policy is on. Postgres stored the policies exactly as it read them:
--
--   agents (0012):            l.agent_id = l.id        never true
--   agent_disclosures (0011): l.agent_id = l.agent_id  always true
--
-- The first meant anon could never read any agent's unit preference, so the
-- public page always fell back to metric. The second meant that once any
-- agent had a published listing, anon could read every agent's disclosure —
-- including agents who had never published anything.
--
-- Both are recreated with the outer table named. Nothing else changes.

drop policy "Anyone can read the unit preference of a published agent" on public.agents;

create policy "Anyone can read the unit preference of a published agent"
  on public.agents for select to anon
  using (
    exists (
      select 1 from public.listings l
      where l.agent_id = agents.id and l.status <> 'draft'
    )
  );

drop policy "Anyone can read the disclosure of a published agent" on public.agent_disclosures;

create policy "Anyone can read the disclosure of a published agent"
  on public.agent_disclosures for select to anon
  using (
    exists (
      select 1 from public.listings l
      where l.agent_id = agent_disclosures.agent_id and l.status <> 'draft'
    )
  );
