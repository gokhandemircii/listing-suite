import { redirect } from "next/navigation";

import { DEFAULT_DESCRIPTION_LIMIT } from "@/lib/listings/portals";
import { createClient } from "@/lib/supabase/server";

import { PortalForm } from "./portal-form";

export const metadata = { title: "İlan uzunluğu" };

export default async function PortalSettingsPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") redirect("/login");

  const { data: agent } = await supabase
    .from("agents")
    .select("default_description_limit")
    .eq("id", userId)
    .maybeSingle();

  if (!agent) redirect("/onboarding");

  return (
    <main className="ui-page">
      <h1 className="ui-title">İlan uzunluğu</h1>
      <p className="ui-sub mt-2">
        Portaller ilan metnine farklı sınırlar koyar. Hangisine yazdığınızı
        seçin; metinler o uzunluğa yazılsın.
      </p>

      <div className="mt-8">
        <PortalForm
          initialLimit={
            agent.default_description_limit ?? DEFAULT_DESCRIPTION_LIMIT
          }
        />
      </div>
    </main>
  );
}
