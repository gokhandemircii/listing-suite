-- Subscriptions, billed through Paddle.
--
-- Paddle is a merchant of record, which is why it is here rather than a
-- payment processor. It sells to the agent, invoices them, and registers,
-- collects and remits the sales tax in their country — for a product that is
-- explicitly global (section 1), that is the difference between one commercial
-- relationship and a tax registration in every market that takes off.
--
-- What that means for this table: it holds Paddle's view of the subscription
-- and nothing else. No card details, no prices, no invoices. Those live at
-- Paddle, which is where the money does.

create table public.subscriptions (
  agent_id uuid primary key references public.agents (id) on delete cascade,

  -- A16.1: in v1 'team' is seat billing only. There is no shared listing and
  -- no shared brand kit, so the plan changes what is charged and nothing else.
  plan text not null check (plan in ('solo', 'team')),

  paddle_customer_id text not null,
  paddle_subscription_id text not null unique,

  -- Paddle's own vocabulary, stored as it sends it rather than mapped to ours:
  -- a status we invented would drift from the one that decides whether the
  -- agent has actually paid.
  status text not null check (
    status in ('active', 'trialing', 'past_due', 'paused', 'canceled')
  ),

  /** The price the subscription is on, so a plan change is visible here. */
  paddle_price_id text,

  /** When the paid-for period runs out. Null while Paddle has not said. */
  current_period_end timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.subscriptions is
  'Paddle is the merchant of record. This is a copy of what it told us, written only by the webhook.';

alter table public.subscriptions enable row level security;

-- An agent can see their own subscription and change none of it. Billing state
-- is decided by what Paddle says happened, not by what a client asks for.
create policy "Agents can read their own subscription"
  on public.subscriptions for select to authenticated
  using ((select auth.uid()) = agent_id);

revoke all on table public.subscriptions from anon, authenticated;
grant select on table public.subscriptions to authenticated;

-- The webhook writes, and it is the only thing that does. It runs with the
-- service role after verifying Paddle's signature, so it needs the privilege
-- explicitly — bypassing RLS is not the same as being granted anything.
grant select, insert, update on table public.subscriptions to service_role;

-- No delete for anyone. A subscription that ended is 'canceled', which is a
-- fact worth keeping; deleting the row would lose the fact that they ever paid.

create trigger subscriptions_set_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();
