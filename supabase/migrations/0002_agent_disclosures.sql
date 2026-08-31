-- K7: the disclosure block printed verbatim under every text output.
--
-- rendered_block is the only column generation reads. fields and free_text are
-- kept so the settings form can be reopened and edited; they are inputs, not
-- the source of truth for what gets published.

create table public.agent_disclosures (
  agent_id uuid primary key references public.agents (id) on delete cascade,

  -- Which country template was used. Null means the agent wrote their own
  -- block, which is the normal path for every country without a template.
  template_country text
    check (template_country is null or template_country ~ '^[A-Z]{2}$'),

  fields jsonb not null default '{}'::jsonb,
  free_text text,

  -- Printed exactly as stored. The model never sees this as something to
  -- improve — it is appended in code after generation (section 7.1), because a
  -- model that rewrites a licence number produces a wrong licence number.
  rendered_block text not null check (length(trim(rendered_block)) > 0),

  updated_at timestamptz not null default now(),

  -- A row must come from one of the two paths, never neither.
  constraint agent_disclosures_has_source check (
    template_country is not null
    or (free_text is not null and length(trim(free_text)) > 0)
  )
);

comment on table public.agent_disclosures is
  'K7. Generation refuses to start when this row is missing (section 7.5).';

alter table public.agent_disclosures enable row level security;

create policy "Agents can read their own disclosure"
  on public.agent_disclosures for select to authenticated
  using ((select auth.uid()) = agent_id);

create policy "Agents can create their own disclosure"
  on public.agent_disclosures for insert to authenticated
  with check ((select auth.uid()) = agent_id);

create policy "Agents can update their own disclosure"
  on public.agent_disclosures for update to authenticated
  using ((select auth.uid()) = agent_id)
  with check ((select auth.uid()) = agent_id);

revoke all on table public.agent_disclosures from anon, authenticated;
grant select, insert, update on table public.agent_disclosures to authenticated;

-- No delete: K7 has no "turn it off" state. Editing replaces the text; there
-- is no path that leaves an agent with outputs and no disclosure block.

create trigger agent_disclosures_set_updated_at
  before update on public.agent_disclosures
  for each row execute function public.set_updated_at();
