import { describe, expect, it } from "vitest";

import {
  isPaying,
  parsePaddleEvent,
  STATUS_LABEL,
  SUBSCRIPTION_STATUSES,
  type Plan,
} from "./events";

const AGENT = "8f14e45f-ceea-467a-9c4b-3a1a7b2c9d10";

const PRICES: Readonly<Record<string, Plan>> = {
  pri_solo_monthly: "solo",
  pri_team_monthly: "team",
};

/**
 * `data` merges into the default subscription; everything else replaces a
 * top-level field. Spreading the overrides last would drop the defaults, which
 * is a mistake worth not making twice.
 */
function event(
  overrides: { event_type?: string; data?: Record<string, unknown> } = {},
) {
  const { data, ...rest } = overrides;

  return {
    event_type: "subscription.updated",
    ...rest,
    data: {
      id: "sub_01",
      status: "active",
      customer_id: "ctm_01",
      custom_data: { agent_id: AGENT },
      items: [{ price: { id: "pri_solo_monthly" } }],
      current_billing_period: { ends_at: "2026-10-01T00:00:00Z" },
      ...data,
    },
  };
}

describe("parsePaddleEvent", () => {
  it("reads a subscription into the row we keep", () => {
    const parsed = parsePaddleEvent(event(), PRICES);
    expect(parsed).toEqual({
      kind: "subscription",
      update: {
        agentId: AGENT,
        paddleCustomerId: "ctm_01",
        paddleSubscriptionId: "sub_01",
        status: "active",
        paddlePriceId: "pri_solo_monthly",
        plan: "solo",
        currentPeriodEnd: "2026-10-01T00:00:00Z",
      },
    });
  });

  it("handles every subscription event with one path", () => {
    // They all carry the whole subscription, so the status decides rather than
    // the event name.
    for (const eventType of [
      "subscription.created",
      "subscription.updated",
      "subscription.activated",
      "subscription.paused",
    ]) {
      const parsed = parsePaddleEvent(event({ event_type: eventType }), PRICES);
      expect(parsed.kind, eventType).toBe("subscription");
    }
  });

  it("reads a cancellation", () => {
    const parsed = parsePaddleEvent(
      event({ event_type: "subscription.canceled", data: { status: "canceled" } }),
      PRICES,
    );
    expect(parsed.kind === "subscription" && parsed.update.status).toBe("canceled");
  });

  it("takes canceled from the event when the status is one we do not know", () => {
    const parsed = parsePaddleEvent(
      event({ event_type: "subscription.canceled", data: { status: "something_new" } }),
      PRICES,
    );
    expect(parsed.kind === "subscription" && parsed.update.status).toBe("canceled");
  });

  it("maps the price to a plan", () => {
    const parsed = parsePaddleEvent(
      event({ data: { items: [{ price: { id: "pri_team_monthly" } }] } }),
      PRICES,
    );
    expect(parsed.kind === "subscription" && parsed.update.plan).toBe("team");
  });

  it("ignores an event about something else", () => {
    for (const eventType of [
      "transaction.completed",
      "customer.updated",
      "address.created",
    ]) {
      const parsed = parsePaddleEvent(event({ event_type: eventType }), PRICES);
      expect(parsed).toEqual({ kind: "ignored", eventType });
    }
  });
});

describe("what must not be written", () => {
  it("refuses a price it cannot name", () => {
    // Recording a plan we cannot name would look settled while being wrong.
    // The caller fails the request so Paddle retries after the mapping is
    // fixed, rather than losing a paying customer quietly.
    const parsed = parsePaddleEvent(
      event({ data: { items: [{ price: { id: "pri_something_new" } }] } }),
      PRICES,
    );
    expect(parsed).toEqual({ kind: "error", reason: "unknown_price" });
  });

  it("refuses an event with no agent attached", () => {
    // custom_data is set at checkout. Without it there is no way to know whose
    // subscription this is, and guessing from an email would attach a payment
    // to the wrong account.
    for (const data of [
      { custom_data: null },
      { custom_data: {} },
      { custom_data: { agent_id: "not-a-uuid" } },
    ]) {
      expect(parsePaddleEvent(event({ data }), PRICES)).toEqual({
        kind: "error",
        reason: "unusable_payload",
      });
    }
  });

  it("refuses a payload that is not shaped like an event", () => {
    for (const body of [null, 42, "text", {}, { event_type: 5 }]) {
      expect(parsePaddleEvent(body, PRICES).kind, String(body)).toBe("error");
    }
  });

  it("refuses a subscription missing its identifiers", () => {
    for (const data of [{ id: "" }, { customer_id: "" }]) {
      expect(parsePaddleEvent(event({ data }), PRICES)).toEqual({
        kind: "error",
        reason: "unusable_payload",
      });
    }
  });

  it("refuses a status it does not recognise on an ordinary event", () => {
    expect(parsePaddleEvent(event({ data: { status: "invented" } }), PRICES)).toEqual({
      kind: "error",
      reason: "unusable_payload",
    });
  });
});

describe("statuses", () => {
  it("counts only active and trialing as paid up", () => {
    expect(isPaying("active")).toBe(true);
    expect(isPaying("trialing")).toBe(true);
    expect(isPaying("past_due")).toBe(false);
    expect(isPaying("paused")).toBe(false);
    expect(isPaying("canceled")).toBe(false);
  });

  it("has a label for every status", () => {
    for (const status of SUBSCRIPTION_STATUSES) {
      expect(STATUS_LABEL[status]?.length).toBeGreaterThan(0);
    }
  });
});
