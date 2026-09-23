import Link from "next/link";
import { redirect } from "next/navigation";

import {
  isPaying,
  STATUS_LABEL,
  SUBSCRIPTION_STATUSES,
  type SubscriptionStatus,
} from "@/lib/billing/events";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Billing" };

/**
 * What the agent is on, and where to change it.
 *
 * Paddle is the merchant of record: it sells to the agent, invoices them and
 * handles the sales tax in their country. So this page shows the state and
 * hands off — the card, the invoices and the cancellation all live at Paddle,
 * and duplicating any of it here would mean two places that can disagree.
 */
export default async function BillingPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") redirect("/login");

  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("plan, status, current_period_end")
    .eq("agent_id", userId)
    .maybeSingle();

  const status = SUBSCRIPTION_STATUSES.includes(
    subscription?.status as SubscriptionStatus,
  )
    ? (subscription?.status as SubscriptionStatus)
    : null;

  const checkoutUrl = process.env.NEXT_PUBLIC_PADDLE_CHECKOUT_URL;

  return (
    <main className="mx-auto w-full max-w-xl p-6">
      <h1 className="text-xl font-semibold tracking-tight">Billing</h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        Your subscription is handled by Paddle, who invoice you and take care of
        the sales tax where you are.
      </p>

      <div className="mt-8 rounded-md border border-black/10 p-4 dark:border-white/15">
        {subscription && status ? (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-sm font-medium capitalize">
                {subscription.plan} plan
              </span>
              <span
                className={`rounded px-2 py-0.5 text-xs ${
                  isPaying(status)
                    ? "bg-green-600/10 text-green-700 dark:text-green-400"
                    : "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                }`}
              >
                {STATUS_LABEL[status]}
              </span>
            </div>

            {subscription.current_period_end && (
              <p className="mt-2 text-xs text-black/60 dark:text-white/60">
                {status === "canceled" ? "Access until " : "Renews on "}
                {new Date(subscription.current_period_end).toLocaleDateString(
                  "en-GB",
                  { day: "numeric", month: "long", year: "numeric" },
                )}
                .
              </p>
            )}

            {status === "past_due" && (
              <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
                Paddle could not take the last payment. Update your card from
                the receipt they emailed you.
              </p>
            )}
          </>
        ) : (
          <>
            <p className="text-sm font-medium">No subscription yet</p>
            <p className="mt-1 text-xs text-black/60 dark:text-white/60">
              Listing Suite is in a closed beta and billing is not switched on
              for beta accounts.
            </p>
          </>
        )}
      </div>

      {checkoutUrl && !subscription && (
        <a
          href={checkoutUrl}
          className="mt-4 inline-block rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background"
        >
          Subscribe
        </a>
      )}

      <p className="mt-8 text-xs text-black/60 dark:text-white/50">
        Invoices, card details and cancellation are all in the receipt emails
        Paddle sends you.{" "}
        <Link href="/terms" className="underline underline-offset-4">
          Terms
        </Link>
      </p>
    </main>
  );
}
