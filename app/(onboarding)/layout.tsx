import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

/**
 * Onboarding sits in its own route group rather than under (app).
 *
 * The (app) layout sends anyone without a profile here; if this page lived
 * inside (app) that would be an infinite redirect. The gate is mirrored: signed
 * out goes to login, already onboarded goes to the app.
 */
export default async function OnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (typeof userId !== "string") redirect("/login");

  const { data: agent } = await supabase
    .from("agents")
    .select("id")
    .eq("id", userId)
    .maybeSingle();

  if (agent) redirect("/listings");

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 p-6">
      <span className="font-serif text-lg tracking-tight text-ink">
        Listing&nbsp;Suite
      </span>
      <div className="ui-panel w-full max-w-sm p-6 sm:p-7">{children}</div>
    </main>
  );
}
