import { redirect } from "next/navigation";

import { COUNTRIES } from "@/lib/geo/countries";
import { countryOptions, currencyOptions } from "@/lib/geo/display";
import { CURRENCIES } from "@/lib/money/currencies";
import { createClient } from "@/lib/supabase/server";
import { interiorUnit, type UnitPreference } from "@/lib/units/convert";

import { ListingForm } from "../listing-form";
import { loadCatalog } from "../queries";

export const metadata = { title: "Yeni ilan" };

export default async function NewListingPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") redirect("/login");

  const [{ data: agent }, catalog] = await Promise.all([
    supabase
      .from("agents")
      .select("country_code, currency_code, unit_preference")
      .eq("id", userId)
      .maybeSingle(),
    loadCatalog(supabase),
  ]);

  if (!agent) redirect("/onboarding");

  const unitPreference: UnitPreference =
    agent.unit_preference === "imperial" ? "imperial" : "metric";

  return (
    <main className="ui-page max-w-3xl">
      <h1 className="ui-title">Yeni ilan</h1>
      <p className="ui-sub mt-2 max-w-prose">
        Bir kez girin. Yayımlayacağınız her şey buradakilerden yazılır; eksik
        bıraktığınız hiçbir şey metinde geçmez.
      </p>

      <div className="mt-10">
        <ListingForm
          mode="create"
          catalog={catalog}
          countries={countryOptions(COUNTRIES)}
          currencies={currencyOptions(CURRENCIES)}
          unitPreference={unitPreference}
          initialFeatures={[]}
          initial={{
            // The agent's own country and currency seed the form; both are
            // editable, because listing abroad is an ordinary case.
            countryCode: agent.country_code,
            currencyCode: agent.currency_code,
            adminArea: "",
            locality: "",
            postalCode: "",
            addressLine: "",
            propertyType: "apartment",
            listingKind: "sale",
            beds: "",
            baths: "",
            rooms: "",
            area: "",
            lot: "",
            lotUnit: interiorUnit(unitPreference),
            yearBuilt: "",
            price: "",
            monthlyDues: "",
            deposit: "",
            portalReference: "",
            status: "draft",
          }}
        />
      </div>
    </main>
  );
}
