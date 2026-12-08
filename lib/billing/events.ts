/**
 * Reading a Paddle webhook into the one row this product keeps about billing.
 *
 * Pure: no network, no database, no secret. What arrives is untrusted JSON
 * whose signature has already been checked, and this decides whether it says
 * something we can act on.
 */

import { z } from "zod";

export const PLANS = ["solo", "team"] as const;
export type Plan = (typeof PLANS)[number];

/**
 * What each plan is called on screen. The stored value stays English, like
 * every other identifier (section 8); only the label is Turkish.
 *
 * "team" shows as "Ofis" because that is what a Turkish estate agency calls
 * itself, and because the plan is seat billing rather than a shared
 * workspace (A16.1) — "Takım" would promise sharing that does not exist.
 */
export const PLAN_LABEL: Readonly<Record<Plan, string>> = {
  solo: "Solo",
  team: "Ofis",
};

/** Paddle's own vocabulary, stored as it sends it. */
export const SUBSCRIPTION_STATUSES = [
  "active",
  "trialing",
  "past_due",
  "paused",
  "canceled",
] as const;

export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export type SubscriptionUpdate = {
  agentId: string;
  paddleCustomerId: string;
  paddleSubscriptionId: string;
  status: SubscriptionStatus;
  paddlePriceId: string | null;
  plan: Plan;
  currentPeriodEnd: string | null;
};

export type ParsedEvent =
  | { kind: "subscription"; update: SubscriptionUpdate }
  /** A real event about something we do not track. Acknowledge and move on. */
  | { kind: "ignored"; eventType: string }
  /**
   * Something is wrong at our end, not Paddle's — an unmapped price, usually a
   * missing environment variable. The caller should fail the request so Paddle
   * retries, because dropping it would quietly lose a paying customer.
   */
  | { kind: "error"; reason: "unknown_price" | "unusable_payload" };

const eventSchema = z.object({
  event_type: z.string(),
  data: z.unknown(),
});

const subscriptionSchema = z.object({
  id: z.string().min(1),
  status: z.string(),
  customer_id: z.string().min(1),
  custom_data: z
    .object({ agent_id: z.string().uuid().optional() })
    .nullish(),
  items: z
    .array(z.object({ price: z.object({ id: z.string() }).nullish() }))
    .nullish(),
  current_billing_period: z
    .object({ ends_at: z.string().nullish() })
    .nullish(),
});

function isStatus(value: string): value is SubscriptionStatus {
  return (SUBSCRIPTION_STATUSES as readonly string[]).includes(value);
}

/**
 * Which events change the row.
 *
 * Every subscription.* event carries the whole subscription, so one handler
 * covers creation, plan changes, pauses and cancellation. Transactions are
 * ignored on purpose: a payment that does not change the subscription's state
 * changes nothing we store, and Paddle is the place to read a payment history.
 */
export function parsePaddleEvent(
  body: unknown,
  priceToPlan: Readonly<Record<string, Plan>>,
): ParsedEvent {
  const envelope = eventSchema.safeParse(body);
  if (!envelope.success) return { kind: "error", reason: "unusable_payload" };

  const eventType = envelope.data.event_type;
  if (!eventType.startsWith("subscription.")) {
    return { kind: "ignored", eventType };
  }

  const parsed = subscriptionSchema.safeParse(envelope.data.data);
  if (!parsed.success) return { kind: "error", reason: "unusable_payload" };

  const subscription = parsed.data;

  // Set at checkout. Without it there is no way to know whose subscription
  // this is, and guessing from the email address would attach a payment to the
  // wrong account.
  const agentId = subscription.custom_data?.agent_id;
  if (!agentId) return { kind: "error", reason: "unusable_payload" };

  // Paddle's own word for the state, and we store the ones we know about.
  // "subscription.canceled" arrives with status "canceled", so the event type
  // never has to be interpreted separately.
  const status = isStatus(subscription.status)
    ? subscription.status
    : eventType === "subscription.canceled"
      ? "canceled"
      : null;

  if (status === null) return { kind: "error", reason: "unusable_payload" };

  const priceId = subscription.items?.[0]?.price?.id ?? null;
  const plan = priceId ? priceToPlan[priceId] : undefined;

  // Recording a plan we cannot name would be worse than recording nothing: it
  // would look settled while being wrong.
  if (!plan) return { kind: "error", reason: "unknown_price" };

  return {
    kind: "subscription",
    update: {
      agentId,
      paddleCustomerId: subscription.customer_id,
      paddleSubscriptionId: subscription.id,
      status,
      paddlePriceId: priceId,
      plan,
      currentPeriodEnd: subscription.current_billing_period?.ends_at ?? null,
    },
  };
}

/** Whether a status means the agent is currently paid up. */
export function isPaying(status: SubscriptionStatus): boolean {
  return status === "active" || status === "trialing";
}

/** What the billing page says about each state, in the agent's terms. */
export const STATUS_LABEL: Readonly<Record<SubscriptionStatus, string>> = {
  // Shown to the agent. The stored status keeps Paddle's own words (section 5);
  // only the label is Turkish.
  active: "Aktif",
  trialing: "Deneme",
  past_due: "Ödeme alınamadı",
  paused: "Duraklatıldı",
  canceled: "İptal edildi",
};
