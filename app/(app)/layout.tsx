import Link from "next/link";
import { redirect } from "next/navigation";

import { signOut } from "@/app/(auth)/actions";

import { Feedback } from "./feedback";
import { createClient } from "@/lib/supabase/server";

/**
 * Two gates for everything inside (app).
 *
 * Signed in — uses getClaims() rather than getSession(): a session read from
 * cookies is whatever the browser sent, while getClaims() verifies the token
 * signature.
 *
 * Onboarded — a signed-in user without an agents row cannot get past here.
 * ListingContext (section 7.1) needs country, currency and unit preference to
 * exist, so letting someone reach the listing form without them only moves the
 * failure somewhere harder to explain.
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email;
  const userId = data?.claims?.sub;

  if (typeof userId !== "string") redirect("/login");

  const { data: agent } = await supabase
    .from("agents")
    .select("id")
    .eq("id", userId)
    .maybeSingle();

  if (!agent) redirect("/onboarding");

  return (
    <div className="flex min-h-full flex-1 flex-col">
      {/* Wraps on a phone. On one line it ran off a 375px screen and took
          Sign out with it — there was no way to sign out on mobile. */}
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-black/10 px-4 py-3 sm:px-6 dark:border-white/15">
        <nav className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:gap-x-6">
          <Link href="/listings" className="text-sm font-semibold tracking-tight">
            Listing Suite
          </Link>
          <Link
            href="/brand"
            className="text-sm text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white"
          >
            Marka
          </Link>
          <Link
            href="/settings/billing"
            className="text-sm text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white"
          >
            Abonelik
          </Link>
          <Link
            href="/settings/disclosure"
            className="text-sm text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white"
          >
            Zorunlu bilgiler
          </Link>
        </nav>
        <div className="flex min-w-0 items-center gap-4">
          {typeof email === "string" && (
            <span className="hidden max-w-[16rem] truncate text-sm text-black/60 sm:inline dark:text-white/60">
              {email}
            </span>
          )}
          <form action={signOut}>
            <button type="submit" className="text-sm underline underline-offset-4">
              Çıkış yap
            </button>
          </form>
        </div>
      </header>
      <div className="flex flex-1 flex-col">{children}</div>

      {/* Beta (section 11, phase 4). Every signed-in page, so nobody has to
          hunt for where to say something. */}
      <Feedback />
    </div>
  );
}
