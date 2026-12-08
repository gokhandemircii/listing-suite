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
/** Nav items share one shape, so no screen's link looks like a different control. */
function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="shrink-0 text-[13px] whitespace-nowrap text-ink-muted transition-colors duration-150 hover:text-ink"
    >
      {children}
    </Link>
  );
}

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
      {/* Two rows on a phone, one on a desktop. Wrapping the links into the
          same row as Sign out used to push it off a 375px screen, leaving no
          way to sign out on mobile; here the identity row is never crowded
          and the links scroll sideways instead of stacking. */}
      <header className="sticky top-0 z-20 border-b border-line bg-ground/85 backdrop-blur-sm">
        <div className="mx-auto w-full max-w-5xl px-6">
          <div className="flex items-center justify-between gap-4 py-3.5">
            <Link
              href="/listings"
              className="font-serif text-[15px] tracking-tight text-ink"
            >
              Listing&nbsp;Suite
            </Link>

            <nav className="hidden items-center gap-7 sm:flex">
              <NavLink href="/listings">İlanlar</NavLink>
              <NavLink href="/brand">Marka</NavLink>
              <NavLink href="/settings/profile">Profil</NavLink>
              <NavLink href="/settings/billing">Abonelik</NavLink>
              <NavLink href="/settings/disclosure">Zorunlu bilgiler</NavLink>
            <NavLink href="/settings/portal">İlan uzunluğu</NavLink>
              <NavLink href="/settings/data">Verilerim</NavLink>
            </nav>

            <div className="flex min-w-0 items-center gap-4">
              {typeof email === "string" && (
                <span className="hidden max-w-[16rem] truncate text-[13px] text-ink-faint lg:inline">
                  {email}
                </span>
              )}
              <form action={signOut}>
                <button type="submit" className="btn-quiet text-[13px]">
                  Çıkış yap
                </button>
              </form>
            </div>
          </div>

          <nav className="-mx-6 flex items-center gap-6 overflow-x-auto px-6 pb-3 sm:hidden [&::-webkit-scrollbar]:hidden">
            <NavLink href="/listings">İlanlar</NavLink>
            <NavLink href="/brand">Marka</NavLink>
            <NavLink href="/settings/profile">Profil</NavLink>
            <NavLink href="/settings/billing">Abonelik</NavLink>
            <NavLink href="/settings/disclosure">Zorunlu bilgiler</NavLink>
            <NavLink href="/settings/portal">İlan uzunluğu</NavLink>
            <NavLink href="/settings/data">Verilerim</NavLink>
          </nav>
        </div>
      </header>
      <div className="flex flex-1 flex-col">{children}</div>

      {/* Beta (section 11, phase 4). Every signed-in page, so nobody has to
          hunt for where to say something. */}
      <Feedback />
    </div>
  );
}
