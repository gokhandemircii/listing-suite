import { redirect } from "next/navigation";

import { COUNTRIES } from "@/lib/geo/countries";
import { countryOptions, currencyOptions } from "@/lib/geo/display";
import { CURRENCIES } from "@/lib/money/currencies";
import { createClient } from "@/lib/supabase/server";

import { ProfileForm } from "./profile-form";

export const metadata = { title: "Profil" };

export default async function ProfileSettingsPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") redirect("/login");

  const { data: agent } = await supabase
    .from("agents")
    .select("full_name, country_code, currency_code, unit_preference, phone")
    .eq("id", userId)
    .maybeSingle();

  if (!agent) redirect("/onboarding");

  return (
    <main className="ui-page">
      <h1 className="ui-title">Profil</h1>
      <p className="ui-sub mt-2 max-w-prose">
        Adınız ve telefonunuz ürettiğiniz her belgede görünür. Değiştiğinde
        burada güncelleyin.
      </p>

      <div className="mt-8">
        {/* Named and ordered in Turkish at render time; the generated lists
            stay English and canonical (section 8). */}
        <ProfileForm
          countries={countryOptions(COUNTRIES)}
          currencies={currencyOptions(CURRENCIES)}
          initial={{
            fullName: agent.full_name,
            countryCode: agent.country_code,
            currencyCode: agent.currency_code,
            unitPreference:
              agent.unit_preference === "imperial" ? "imperial" : "metric",
            phone: agent.phone ?? "",
          }}
        />
      </div>
    </main>
  );
}
