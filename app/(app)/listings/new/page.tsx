import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { interiorUnit, type UnitPreference } from "@/lib/units/convert";

import { ListingForm } from "../listing-form";
import { loadCatalog } from "../queries";

export const metadata = { title: "New listing" };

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
    <main className="mx-auto w-full max-w-3xl p-6">
      <h1 className="text-xl font-semibold tracking-tight">New listing</h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        Enter it once. Everything you publish is written from what is here, so
        anything you leave out will not appear in the copy.
      </p>

      <div className="mt-8">
        <ListingForm
          mode="create"
          catalog={catalog}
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
            propertyType: "house",
            beds: "",
            baths: "",
            rooms: "",
            area: "",
            lot: "",
            lotUnit: interiorUnit(unitPreference),
            yearBuilt: "",
            price: "",
            portalReference: "",
            status: "draft",
          }}
        />
      </div>
    </main>
  );
}
