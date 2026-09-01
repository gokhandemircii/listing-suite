-- Feedback from agents in the beta (section 11, phase 4).
--
-- Deliberately plain: a message, and where they were when they wrote it. A
-- form with categories and severities collects worse feedback than a box does,
-- because it asks someone to classify a problem before they have described it.

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agents (id) on delete cascade,

  message text not null check (length(trim(message)) between 1 and 4000),

  -- The path they were on. Saves the founder asking "where were you?" and
  -- saves the agent explaining.
  page text check (page is null or length(page) <= 200),

  created_at timestamptz not null default now()
);

comment on table public.feedback is
  'Read in the SQL editor. An agent can write and read their own; nobody can read anyone else''s.';

create index feedback_created_idx on public.feedback (created_at desc);

alter table public.feedback enable row level security;

create policy "Agents can send feedback"
  on public.feedback for insert to authenticated
  with check ((select auth.uid()) = agent_id);

-- Reading their own is what lets the form say "sent" honestly rather than
-- hoping. Reading anyone else's is not on offer.
create policy "Agents can read their own feedback"
  on public.feedback for select to authenticated
  using ((select auth.uid()) = agent_id);

revoke all on table public.feedback from anon, authenticated;
grant select, insert on table public.feedback to authenticated;

-- No update and no delete. A sent message stays sent; an agent who wants to
-- correct one writes another, which is also what they would do in an email.
