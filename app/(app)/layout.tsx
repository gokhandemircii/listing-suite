import { redirect } from "next/navigation";

import { signOut } from "@/app/(auth)/actions";
import { createClient } from "@/lib/supabase/server";

/**
 * The auth gate for everything inside (app).
 *
 * Uses getClaims() rather than getSession(): a session read from cookies is
 * whatever the browser sent, while getClaims() verifies the token signature.
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email;

  if (!data?.claims?.sub) redirect("/login");

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-black/10 px-6 py-3 dark:border-white/15">
        <span className="text-sm font-semibold tracking-tight">Listing Suite</span>
        <div className="flex items-center gap-4">
          {typeof email === "string" && (
            <span className="text-sm text-black/60 dark:text-white/60">{email}</span>
          )}
          <form action={signOut}>
            <button type="submit" className="text-sm underline underline-offset-4">
              Sign out
            </button>
          </form>
        </div>
      </header>
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
