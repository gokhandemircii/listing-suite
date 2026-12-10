import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { COUNTRIES } from "@/lib/geo/countries";
import { countryOptions, currencyOptions } from "@/lib/geo/display";
import { CURRENCIES } from "@/lib/money/currencies";
import { systemLines } from "@/lib/ai/system-lines";
import { completenessSuggestions } from "@/lib/listings/completeness";
import { createClient } from "@/lib/supabase/server";
import type { UnitPreference } from "@/lib/units/convert";

import { duplicateListing } from "../actions";
import { ListingForm } from "../listing-form";

import { ListingStatusControl } from "./listing-status";
import { ShareLink } from "./share-link";
import {
  loadLatestOutputs,
  loadOutputHistory,
  loadQuotaRemaining,
} from "../outputs-queries";
import {
  loadCatalog,
  loadListingPhotos,
  loadSelectedFeatures,
  toFormValues,
} from "../queries";
import { DeleteListing } from "./delete-listing";
import { EnglishOutputs } from "./english-outputs";
import { loadListingContext } from "@/lib/ai/load-context";
import { socialCardContent } from "@/lib/render/social-card";

/** The product's own ground, for an agent who has not set a brand colour. */
const DEFAULT_CARD_COLOR = "#0c0c0d";

import { FlyerLinks } from "./flyer-links";
import { SocialCard } from "./social-card";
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
        "id, slug, country_code, admin_area, locality, postal_code, address_line, property_type, listing_kind, beds, baths, rooms, area_sqm, lot_sqm, year_built, price_minor_units, monthly_dues_minor_units, deposit_minor_units, currency_code, portal_reference, status, description_limit, facts_updated_at",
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
    outputHistory,
    quotaLeft,
    { data: disclosure },
    { data: brandKit },
    loadedContext,
  ] = await Promise.all([
    loadSelectedFeatures(supabase, listing.id),
    loadListingPhotos(supabase, listing.id),
    loadLatestOutputs(supabase, listing.id, "tr"),
    loadLatestOutputs(supabase, listing.id, "en"),
    loadOutputHistory(supabase, listing.id, "tr"),
    loadQuotaRemaining(supabase),
    supabase
      .from("agent_disclosures")
      .select("rendered_block")
      .eq("agent_id", userId)
      .maybeSingle(),
    supabase
      .from("brand_kits")
      .select("primary_color, logo_path")
      .eq("agent_id", userId)
      .maybeSingle(),
    // The same object the outputs are written from, for the same reason: the
    // card may say only what the listing records (K2), and it carries the
    // disclosure block (K7), so there is no card without one.
    loadListingContext(supabase, listing.id, userId),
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

  // Section 6.4's rare path is usually a thin listing rather than a hard
  // sentence: a writer with four facts pads, and padding is what the K2 check
  // catches. Saying so before generation is cheaper than a repair round, and
  // it costs no model call.
  const suggestions = completenessSuggestions({
    featureCount: selectedFeatures.length,
    photoCount: photos.length,
    hasFrontExterior: photos.some((photo) => photo.isFrontExterior),
    labelledPhotoCount: photos.filter(
      (photo) => (photo.roomLabel ?? "").trim() !== "",
    ).length,
    hasArea: listing.area_sqm !== null,
    hasPrice: listing.price_minor_units !== null,
    hasYearBuilt: listing.year_built !== null,
    hasRoomCounts: listing.beds !== null || listing.rooms !== null,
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
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <ListingStatusControl
            listingId={listing.id}
            status={listing.status}
            kind={listing.listing_kind === "rent" ? "rent" : "sale"}
          />
          {listing.status !== "draft" && (
            <div className="flex items-center gap-3">
              <a
                href={`/p/${listing.slug}`}
                className="ui-link text-[13px] text-ink-muted"
              >
                Mülk sayfası
              </a>
              <ShareLink slug={listing.slug} />
            </div>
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

      {suggestions.length > 0 && (
        <div className="mt-14 border-t border-line pt-12">
          <h2 className="ui-section-title">Metni neler iyileştirir</h2>
          <p className="ui-sub mt-1.5 max-w-prose">
            Metinler yalnızca buraya girdiklerinizden yazılır. Aşağıdakiler
            eksik; eklerseniz çıktılar belirgin biçimde değişir.
          </p>
          <ul className="mt-4 flex flex-col gap-3">
            {suggestions.map((suggestion) => (
              <li key={suggestion.key} className="flex flex-col gap-0.5">
                <span className="text-[15px]">{suggestion.label}</span>
                <span className="text-[13px] text-ink-faint">
                  {suggestion.why}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-14 border-t border-line pt-12">
        <Outputs
          listingId={listing.id}
          slug={listing.slug}
          saved={savedOutputs}
          history={outputHistory}
          suffix={suffix}
          descriptionLimit={
            listing.description_limit ?? agent.default_description_limit
          }
          listingLimit={listing.description_limit}
          quotaLeft={quotaLeft}
          factsUpdatedAt={listing.facts_updated_at}
        />
      </div>

      <div className="mt-14 border-t border-line pt-12">
        <EnglishOutputs
          listingId={listing.id}
          slug={listing.slug}
          turkish={savedOutputs}
          english={englishOutputs}
          suffix={englishSuffix}
          factsUpdatedAt={listing.facts_updated_at}
        />
      </div>

      <div className="mt-14 border-t border-line pt-12">
        <FlyerLinks listingId={listing.id} photoCount={photos.length} />
      </div>

      {loadedContext.ok && (
        <div className="mt-14 border-t border-line pt-12">
          <SocialCard
            listingId={listing.id}
            slug={listing.slug}
            content={socialCardContent(loadedContext.context)}
            photos={photos.map((photo) => ({
              id: photo.id,
              label:
                photo.roomLabel ??
                (photo.isFrontExterior ? "Ön cephe" : "Fotoğraf"),
            }))}
            brandColor={brandKit?.primary_color ?? DEFAULT_CARD_COLOR}
            hasLogo={Boolean(brandKit?.logo_path)}
          />
        </div>
      )}

      {/* Same building, next flat. The copy takes the facts and the
          features and leaves the photographs, the outputs and the page
          address behind — see duplicateListing. */}
      <div className="mt-14 border-t border-line pt-10">
        <form action={duplicateListing}>
          <input type="hidden" name="listingId" value={listing.id} />
          <button type="submit" className="btn btn-sm">
            Bu ilanı kopyala
          </button>
        </form>
        <p className="mt-2 text-xs text-ink-faint">
          Bilgileri ve özellikleri taslak bir ilana kopyalar. Fotoğraflar ve
          yazılmış metinler kopyalanmaz.
        </p>
      </div>

      <div className="mt-10 border-t border-line pt-10">
        <DeleteListing listingId={listing.id} address={listing.address_line} />
        <p className="mt-2 text-xs text-ink-faint">
          İlanı ve ondan üretilen her şeyi siler.
        </p>
      </div>
    </main>
  );
}
