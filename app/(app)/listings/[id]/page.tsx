import { notFound, redirect } from "next/navigation";

import { COUNTRIES } from "@/lib/geo/countries";
import { countryOptions, currencyOptions } from "@/lib/geo/display";
import { CURRENCIES } from "@/lib/money/currencies";
import { systemLines } from "@/lib/ai/system-lines";
import { createClient } from "@/lib/supabase/server";
import type { UnitPreference } from "@/lib/units/convert";

import { ListingForm } from "../listing-form";
import { loadLatestOutputs } from "../outputs-queries";
import {
  loadCatalog,
  loadListingPhotos,
  loadSelectedFeatures,
  toFormValues,
} from "../queries";
import { DeleteListing } from "./delete-listing";
import { EnglishOutputs } from "./english-outputs";
import { FlyerLinks } from "./flyer-links";
import { Outputs } from "./outputs";
import { PhotoSets } from "./photo-sets";
import { Photos } from "./photos";

export const metadata = { title: "İlan" };

export default async function ListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") redirect("/login");

  // RLS already limits this to the caller's own rows, so a listing belonging
  // to someone else comes back empty and reads as not found — which is what it
  // is, from here.
  const [{ data: agent }, { data: listing }, catalog] = await Promise.all([
    supabase
      .from("agents")
      .select("unit_preference, default_description_limit")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("listings")
      .select(
        "id, slug, country_code, admin_area, locality, postal_code, address_line, property_type, beds, baths, rooms, area_sqm, lot_sqm, year_built, price_minor_units, monthly_dues_minor_units, currency_code, portal_reference, status",
      )
      .eq("id", id)
      .maybeSingle(),
    loadCatalog(supabase),
  ]);

  if (!agent) redirect("/onboarding");
  if (!listing) notFound();

  const unitPreference: UnitPreference =
    agent.unit_preference === "imperial" ? "imperial" : "metric";

  const [
    selectedFeatures,
    photos,
    savedOutputs,
    englishOutputs,
    { data: disclosure },
  ] = await Promise.all([
    loadSelectedFeatures(supabase, listing.id),
    loadListingPhotos(supabase, listing.id),
    loadLatestOutputs(supabase, listing.id, "tr"),
    loadLatestOutputs(supabase, listing.id, "en"),
    supabase
      .from("agent_disclosures")
      .select("rendered_block")
      .eq("agent_id", userId)
      .maybeSingle(),
  ]);

  // K6 and K7: the lines the system adds under every output. Shown under each
  // output and included in what Copy puts on the clipboard, because copying
  // into a portal is how most of these outputs are published.
  const suffix = systemLines({
    disclosureBlock: disclosure?.rendered_block ?? "",
    anyVirtuallyStaged: photos.some((photo) => photo.isVirtuallyStaged),
  });

  // The same two lines under an English rendering. Only the staging notice
  // changes language; the disclosure block is printed as the agent entered
  // it, because a trade name and a licence number are not translated (K7).
  const englishSuffix = systemLines({
    disclosureBlock: disclosure?.rendered_block ?? "",
    anyVirtuallyStaged: photos.some((photo) => photo.isVirtuallyStaged),
    language: "en",
  });

  return (
    <main className="mx-auto w-full max-w-3xl p-6">
      <h1 className="text-xl font-semibold tracking-tight">
        {listing.address_line}
      </h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        {listing.locality}
      </p>

      <div className="mt-8">
        <ListingForm
          mode="edit"
          listingId={listing.id}
          catalog={catalog}
          countries={countryOptions(COUNTRIES)}
          currencies={currencyOptions(CURRENCIES)}
          unitPreference={unitPreference}
          initial={toFormValues(listing, unitPreference)}
          initialFeatures={selectedFeatures}
        />
      </div>

      <div className="mt-12 border-t border-black/10 pt-10 dark:border-white/15">
        <Photos listingId={listing.id} photos={photos} />
      </div>

      <div className="mt-12 border-t border-black/10 pt-10 dark:border-white/15">
        <PhotoSets listingId={listing.id} photos={photos} />
      </div>

      <div className="mt-12 border-t border-black/10 pt-10 dark:border-white/15">
        <Outputs
          listingId={listing.id}
          saved={savedOutputs}
          suffix={suffix}
          descriptionLimit={agent.default_description_limit}
        />
      </div>

      <div className="mt-12 border-t border-black/10 pt-10 dark:border-white/15">
        <EnglishOutputs
          listingId={listing.id}
          turkish={savedOutputs}
          english={englishOutputs}
          suffix={englishSuffix}
        />
      </div>

      <div className="mt-12 border-t border-black/10 pt-10 dark:border-white/15">
        <FlyerLinks listingId={listing.id} />
      </div>

      <div className="mt-12 border-t border-black/10 pt-6 dark:border-white/15">
        <DeleteListing listingId={listing.id} address={listing.address_line} />
        <p className="mt-2 text-xs text-black/60 dark:text-white/50">
          İlanı ve ondan üretilen her şeyi siler.
        </p>
      </div>
    </main>
  );
}
