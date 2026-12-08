import Link from "next/link";
import { redirect } from "next/navigation";

import {
  isPaying,
  PLAN_LABEL,
  STATUS_LABEL,
  type Plan,
  SUBSCRIPTION_STATUSES,
  type SubscriptionStatus,
} from "@/lib/billing/events";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Abonelik" };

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
    <main className="ui-page max-w-xl">
      <h1 className="ui-title">Abonelik</h1>
      <p className="ui-sub mt-2 max-w-prose">
        Aboneliğiniz Paddle üzerinden yürüyor; faturanızı onlar kesiyor ve
        bulunduğunuz ülkedeki satış vergisini onlar hallediyor.
      </p>

      <div className="mt-8 ui-panel">
        {subscription && status ? (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-sm font-medium">
                {PLAN_LABEL[subscription.plan as Plan] ?? subscription.plan}{" "}
                planı
              </span>
              <span
                className={`rounded px-2 py-0.5 text-xs ${
                  isPaying(status)
                    ? "bg-green-600/10 text-ink-muted"
                    : "bg-amber-500/10 text-accent"
                }`}
              >
                {STATUS_LABEL[status]}
              </span>
            </div>

            {subscription.current_period_end && (
              <p className="mt-2 text-xs text-ink-muted">
                {status === "canceled" ? "Şu tarihe kadar erişim: " : "Yenilenme tarihi: "}
                {new Date(subscription.current_period_end).toLocaleDateString(
                  "tr-TR",
                  { day: "numeric", month: "long", year: "numeric" },
                )}
                .
              </p>
            )}

            {status === "past_due" && (
              <p className="mt-2 text-xs text-accent">
                Paddle son ödemeyi alamadı. Kartınızı, size e-postayla gönderdiği
                makbuz üzerinden güncelleyin.
              </p>
            )}
          </>
        ) : (
          <>
            <p className="text-sm font-medium">Henüz abonelik yok</p>
            <p className="mt-1 text-xs text-ink-muted">
              Listing Suite kapalı betada ve beta hesaplarında ödeme açık değil.
            </p>
          </>
        )}
      </div>

      {checkoutUrl && !subscription && (
        <a
          href={checkoutUrl}
          className="mt-4 inline-block btn-primary"
        >
          Abone ol
        </a>
      )}

      <p className="mt-8 text-xs text-ink-faint">
        Faturalar, kart bilgileri ve iptal işlemi, Paddle’ın size gönderdiği
        makbuz e-postalarında.{" "}
        <Link href="/terms" className="ui-link">
          Kullanım şartları
        </Link>
      </p>
    </main>
  );
}
