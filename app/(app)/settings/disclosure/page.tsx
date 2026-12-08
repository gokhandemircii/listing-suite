import { redirect } from "next/navigation";

import { templateFor } from "@/lib/disclosures/templates";
import { COUNTRIES } from "@/lib/geo/countries";
import { countryName } from "@/lib/geo/display";
import { createClient } from "@/lib/supabase/server";

import { DisclosureForm } from "./disclosure-form";

export const metadata = { title: "Zorunlu bilgiler" };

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
  const country = countryName(
    countryCode,
    COUNTRIES.find((entry) => entry.code === countryCode)?.name ?? countryCode,
  );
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
    <main className="ui-page max-w-xl">
      <h1 className="ui-title">Zorunlu bilgiler</h1>
      <p className="ui-sub mt-2 max-w-prose">
        Ürettiğiniz her metnin altına basılan blok. Pazarınızın ne beklediğini
        siz bilirsiniz — burası onu tek yerde tutar, böylece hiç unutulmaz.
      </p>

      {!template && (
        <p className="mt-4 ui-panel-quiet p-3 text-sm text-ink-muted">
          {country} için hazır bir formumuz henüz yok, bu yüzden bloğu aşağıya
          kendiniz yazın.
        </p>
      )}

      <div className="mt-10">
        <DisclosureForm
          countryCode={countryCode}
          countryName={country}
          templateFields={template?.fields ?? null}
          initialValues={storedFields}
          initialFreeText={disclosure?.free_text ?? ""}
          initialMode={initialMode}
        />
      </div>
    </main>
  );
}
