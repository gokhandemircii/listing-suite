import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { COUNTRIES } from "@/lib/geo/countries";
import {
  listingStatusLabel,
  type ListingStatus,
} from "@/lib/listings/form";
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
        "id, slug, country_code, admin_area, locality, postal_code, address_line, property_type, listing_kind, beds, baths, rooms, area_sqm, lot_sqm, year_built, price_minor_units, monthly_dues_minor_units, deposit_minor_units, currency_code, portal_reference, status",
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
    <main className="ui-page max-w-3xl">
      <Link
        href="/listings"
        className="text-[13px] text-ink-faint transition-colors duration-150 hover:text-ink"
      >
        ← İlanlar
      </Link>

      <div className="mt-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="ui-title">{listing.address_line}</h1>
          <p className="ui-sub mt-1.5">{listing.locality}</p>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={
              listing.status === "active"
                ? "ui-chip ui-chip-accent"
                : "ui-chip"
            }
          >
            {listingStatusLabel(
              listing.status as ListingStatus,
              listing.listing_kind === "rent" ? "rent" : "sale",
            )}
          </span>
          {listing.status !== "draft" && (
            <a
              href={`/p/${listing.slug}`}
              className="ui-link text-[13px] text-ink-muted"
            >
              Mülk sayfası
            </a>
          )}
        </div>
      </div>

      <div className="mt-10">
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

      <div className="mt-14 border-t border-line pt-12">
        <Photos listingId={listing.id} photos={photos} />
      </div>

      {/* The section draws nothing without photographs, and an empty band
          between two rules reads as something that failed to load. */}
      {photos.length > 0 && (
        <div className="mt-14 border-t border-line pt-12">
          <PhotoSets listingId={listing.id} photos={photos} />
        </div>
      )}

      <div className="mt-14 border-t border-line pt-12">
        <Outputs
          listingId={listing.id}
          saved={savedOutputs}
          suffix={suffix}
          descriptionLimit={agent.default_description_limit}
        />
      </div>

      <div className="mt-14 border-t border-line pt-12">
        <EnglishOutputs
          listingId={listing.id}
          turkish={savedOutputs}
          english={englishOutputs}
          suffix={englishSuffix}
        />
      </div>

      <div className="mt-14 border-t border-line pt-12">
        <FlyerLinks listingId={listing.id} />
      </div>

      <div className="mt-14 border-t border-line pt-10">
        <DeleteListing listingId={listing.id} address={listing.address_line} />
        <p className="mt-2 text-xs text-ink-faint">
          İlanı ve ondan üretilen her şeyi siler.
        </p>
      </div>
    </main>
  );
}
