import { type NextRequest } from "next/server";

import { parsePaddleEvent, type Plan } from "@/lib/billing/events";
import { verifyPaddleSignature } from "@/lib/billing/signature";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Paddle's webhook. Public by necessity — Paddle has to be able to reach it —
 * so the signature is the entire authorisation.
 *
 * The order matters and is not negotiable: read the RAW body, verify, and only
 * then parse. Parsing first and re-serialising changes the bytes and the
 * signature stops matching, which looks like a Paddle outage rather than a bug
 * on our side.
 */

function priceToPlan(): Readonly<Record<string, Plan>> {
  const mapping: Record<string, Plan> = {};

  const solo = process.env.PADDLE_PRICE_SOLO;
  const team = process.env.PADDLE_PRICE_TEAM;

  if (solo) mapping[solo] = "solo";
  if (team) mapping[team] = "team";

  return mapping;
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();

  const verified = verifyPaddleSignature({
    header: request.headers.get("paddle-signature"),
    rawBody,
    secret: process.env.PADDLE_WEBHOOK_SECRET,
    nowSeconds: Math.floor(Date.now() / 1000),
  });

  if (!verified.ok) {
    // Deliberately uninformative to the caller. The reason is logged for us.
    console.warn(`[paddle] rejected a webhook: ${verified.reason}`);
    return new Response("Unauthorized", { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  const parsed = parsePaddleEvent(body, priceToPlan());

  if (parsed.kind === "ignored") {
    return new Response(null, { status: 204 });
  }

  if (parsed.kind === "error") {
    // 500 rather than 200 on purpose. Paddle retries a failed delivery, which
    // gives us a window to add the missing price mapping; acknowledging would
    // lose a paying customer silently.
    console.error(`[paddle] could not use a verified event: ${parsed.reason}`);
    return new Response("Could not process that event", { status: 500 });
  }

  const { update } = parsed;

  try {
    const supabase = createAdminClient();

    const { error } = await supabase.from("subscriptions").upsert(
      {
        agent_id: update.agentId,
        plan: update.plan,
        paddle_customer_id: update.paddleCustomerId,
        paddle_subscription_id: update.paddleSubscriptionId,
        status: update.status,
        paddle_price_id: update.paddlePriceId,
        current_period_end: update.currentPeriodEnd,
      },
      { onConflict: "agent_id" },
    );

    if (error) {
      console.error(`[paddle] could not record the subscription: ${error.message}`);
      return new Response("Could not record that", { status: 500 });
    }
  } catch (cause) {
    console.error(`[paddle] webhook failed: ${String(cause)}`);
    return new Response("Could not record that", { status: 500 });
  }

  return new Response(null, { status: 204 });
}
