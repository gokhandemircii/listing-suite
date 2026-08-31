import { redirect } from "next/navigation";

import { templateFor } from "@/lib/disclosures/templates";
import { COUNTRIES } from "@/lib/geo/countries";
import { createClient } from "@/lib/supabase/server";

import { DisclosureForm } from "./disclosure-form";

export const metadata = { title: "Disclosure" };

export default async function DisclosurePage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") redirect("/login");

  const [{ data: agent }, { data: disclosure }] = await Promise.all([
    supabase.from("agents").select("country_code").eq("id", userId).maybeSingle(),
    supabase
      .from("agent_disclosures")
      .select("template_country, fields, free_text")
      .eq("agent_id", userId)
      .maybeSingle(),
  ]);

  if (!agent) redirect("/onboarding");

  const countryCode = agent.country_code;
  const countryName =
    COUNTRIES.find((country) => country.code === countryCode)?.name ?? countryCode;
  const template = templateFor(countryCode);

  // fields is jsonb, so it arrives as unknown-shaped data. Narrow it before
  // handing it to the form rather than casting and hoping.
  const storedFields =
    disclosure?.fields && typeof disclosure.fields === "object" && !Array.isArray(disclosure.fields)
      ? Object.fromEntries(
          Object.entries(disclosure.fields).filter(
            (entry): entry is [string, string] => typeof entry[1] === "string",
          ),
        )
      : {};

  const initialMode: "template" | "free_text" =
    disclosure?.template_country ? "template" : template && !disclosure ? "template" : "free_text";

  return (
    <main className="mx-auto w-full max-w-xl p-6">
      <h1 className="text-xl font-semibold tracking-tight">Disclosure</h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        The block printed under everything you generate. You know what your market
        expects — this keeps it in one place so it is never left off.
      </p>

      {!template && (
        <p className="mt-4 rounded-md border border-black/10 bg-black/[0.03] p-3 text-sm text-black/60 dark:border-white/15 dark:bg-white/[0.04] dark:text-white/60">
          We do not have a prepared form for {countryName} yet, so write the block
          yourself below.
        </p>
      )}

      <div className="mt-8">
        <DisclosureForm
          countryCode={countryCode}
          countryName={countryName}
          templateFields={template?.fields ?? null}
          initialValues={storedFields}
          initialFreeText={disclosure?.free_text ?? ""}
          initialMode={initialMode}
        />
      </div>
    </main>
  );
}
