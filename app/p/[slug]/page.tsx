import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { readOutputContent } from "@/lib/ai/outputs";
import { PROPERTY_TYPE_LABELS, type PropertyType } from "@/lib/listings/form";
import { formatPrice } from "@/lib/money/format";
import { orderPhotos } from "@/lib/photos/sets";
import { PHOTO_BUCKET } from "@/lib/photos/upload-limits";
import { createClient } from "@/lib/supabase/server";
import {
  formatInteriorArea,
  formatLotArea,
  type UnitPreference,
} from "@/lib/units/convert";

/**
 * The single-property page. No sign-in, no session (section 4).
 *
 * Everything here is reachable because of the anon policies in migration 0011,
 * not because this file decided so: a draft listing simply does not come back
 * from the query. A sold one does, and keeps its page (A16.4) — inbound links
 * are the reason it exists.
 *
 * The photo bucket stays private. Images are served through signed URLs minted
 * here, per request.
 */

const SIGNED_URL_TTL_SECONDS = 3600;

type PageProps = { params: Promise<{ slug: string }> };

type PublicListing = {
  id: string;
  address_line: string;
  locality: string;
  admin_area: string | null;
  postal_code: string | null;
  country_code: string;
  property_type: string;
  status: string;
  beds: number | null;
  baths: number | null;
  rooms: number | null;
  area_sqm: number | null;
  lot_sqm: number | null;
  year_built: number | null;
  price_minor_units: number | null;
  monthly_dues_minor_units: number | null;
  deposit_minor_units: number | null;
  listing_kind: string;
  currency_code: string;
  agent_id: string;
};

/**
 * Once per request. generateMetadata and the page both need it, and without
 * this every view ran the queries and minted every signed photo URL twice.
 */
const loadPage = cache(async (slug: string) => {
  const supabase = await createClient();

  const { data: listing } = await supabase
    .from("listings")
    .select(
      "id, address_line, locality, admin_area, postal_code, country_code, property_type, listing_kind, status, beds, baths, rooms, area_sqm, lot_sqm, year_built, price_minor_units, monthly_dues_minor_units, deposit_minor_units, currency_code, agent_id",
    )
    .eq("slug", slug)
    .maybeSingle();

  if (!listing) return null;

  const [{ data: assets }, { data: photoRows }, { data: disclosure }, { data: agent }] =
    await Promise.all([
      supabase
        .from("assets")
        .select("content, version")
        .eq("listing_id", listing.id)
        .eq("type", "landing_page")
        // The public page is Turkish; an English rendering of the same output
        // is for the agent to send, not something served at this URL.
        .eq("language", "tr")
        .order("version", { ascending: false })
        .limit(1),
      supabase
        .from("listing_photos")
        .select(
          "id, storage_path, sort_order, created_at, is_front_exterior, third_party_virtually_staged, room_label",
        )
        .eq("listing_id", listing.id),
      supabase
        .from("agent_disclosures")
        .select("rendered_block")
        .eq("agent_id", listing.agent_id)
        .maybeSingle(),
      // Only this column is readable by anon (migration 0012), and it is the
      // one that keeps the spec boxes in the same unit as the copy.
      supabase
        .from("agents")
        .select("unit_preference")
        .eq("id", listing.agent_id)
        .maybeSingle(),
    ]);

  const copy = assets?.[0] ? readOutputContent(assets[0].content) : null;

  const ordered = orderPhotos(
    (photoRows ?? []).map((row) => ({
      id: row.id,
      storagePath: row.storage_path,
      sortOrder: row.sort_order,
      createdAt: row.created_at,
      isFrontExterior: row.is_front_exterior,
      isVirtuallyStaged: row.third_party_virtually_staged,
      roomLabel: row.room_label,
    })),
  );

  const photos = await Promise.all(
    ordered.map(async (photo) => {
      const { data: signed } = await supabase.storage
        .from(PHOTO_BUCKET)
        .createSignedUrl(photo.storagePath, SIGNED_URL_TTL_SECONDS);
      return {
        id: photo.id,
        url: signed?.signedUrl ?? null,
        roomLabel: photo.roomLabel,
        isVirtuallyStaged: photo.isVirtuallyStaged,
      };
    }),
  );

  return {
    listing: listing as PublicListing,
    copy,
    photos,
    disclosureBlock: disclosure?.rendered_block ?? null,
    unitPreference: (agent?.unit_preference === "imperial"
      ? "imperial"
      : "metric") as UnitPreference,
  };
});

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const page = await loadPage(slug);
  if (!page) return { title: "Sayfa bulunamadı" };

  const title =
    page.copy?.headline ??
    `${page.listing.address_line}, ${page.listing.locality}`;

  const description = page.copy?.opening ?? undefined;
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  const url = site ? `${site}/p/${slug}` : undefined;

  return {
    title,
    description,
    alternates: url ? { canonical: url } : undefined,
    // Agents share these pages in messages and on social media, where the
    // preview is most of the pitch. The image is the lead photo, served by
    // ./og-image with the staging label when K6 requires it.
    openGraph: {
      title,
      description,
      url,
      type: "website",
      images: page.photos.length > 0 ? [{ url: `/p/${slug}/og-image` }] : undefined,
    },
    twitter: {
      card: page.photos.length > 0 ? "summary_large_image" : "summary",
      title,
      description,
    },
    // A16.4: on the market, search engines are welcome. Off it, the page stays
    // up for the links that point at it but stops being advertised.
    robots:
      page.listing.status === "active"
        ? { index: true, follow: true }
        : { index: false, follow: true },
  };
}

/**
 * A16.4: the page stays up after the listing goes, and says so. A rental that
 * has gone was never "satışta", so the sentence follows the kind rather than
 * telling a visitor the wrong thing about how the property was offered.
 */
function statusBand(status: string, kind: string): string | null {
  if (status === "sold") {
    return kind === "rent"
      ? "Bu mülk artık kiralık değil"
      : "Bu mülk artık satışta değil";
  }
  if (status === "pending") return "Rezerve";
  return null;
}

export default async function PropertyPage({ params }: PageProps) {
  const { slug } = await params;
  const page = await loadPage(slug);
  if (!page) notFound();

  const { listing, copy, photos, disclosureBlock, unitPreference } = page;
  const band = statusBand(listing.status, listing.listing_kind);

  const specs = [
    listing.beds !== null ? { label: "Yatak odası", value: String(listing.beds) } : null,
    listing.baths !== null ? { label: "Banyo", value: String(listing.baths) } : null,
    listing.rooms !== null ? { label: "Toplam oda", value: String(listing.rooms) } : null,
    listing.area_sqm !== null
      ? { label: "Brüt alan", value: formatInteriorArea(listing.area_sqm, unitPreference) }
      : null,
    listing.lot_sqm !== null
      ? { label: "Arsa", value: formatLotArea(listing.lot_sqm, unitPreference) }
      : null,
    listing.year_built !== null
      ? { label: "Yapım yılı", value: String(listing.year_built) }
      : null,
    listing.monthly_dues_minor_units !== null
      ? {
          label: "Aidat",
          value: formatPrice(
            listing.monthly_dues_minor_units,
            listing.currency_code,
          ),
        }
      : null,
    listing.deposit_minor_units !== null && listing.listing_kind === "rent"
      ? {
          label: "Depozito",
          value: formatPrice(
            listing.deposit_minor_units,
            listing.currency_code,
          ),
        }
      : null,
  ].filter((spec): spec is { label: string; value: string } => spec !== null);

  const addressLine = [listing.locality, listing.admin_area, listing.postal_code]
    .filter(Boolean)
    .join(", ");

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10">
      {band && (
        <p className="mb-6 rounded-md border border-black/15 bg-black/[0.04] px-4 py-2 text-sm dark:border-white/20 dark:bg-white/[0.06]">
          {band}
        </p>
      )}

      <h1 className="text-2xl font-semibold tracking-tight">
        {copy?.headline ?? listing.address_line}
      </h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        {listing.address_line}
        {addressLine && ` · ${addressLine}`}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {listing.price_minor_units !== null && (
          <span className="text-xl font-semibold">
            {formatPrice(listing.price_minor_units, listing.currency_code)}
            {listing.listing_kind === "rent" && (
              <span className="text-sm font-normal text-black/60 dark:text-white/60">
                {" "}
                / ay
              </span>
            )}
          </span>
        )}
        <span className="text-sm text-black/60 dark:text-white/60">
          {listing.listing_kind === "rent" ? "Kiralık" : "Satılık"}{" "}
          {(
            PROPERTY_TYPE_LABELS[listing.property_type as PropertyType] ??
            listing.property_type
          ).toLocaleLowerCase("tr")}
        </span>
      </div>

      {photos.length > 0 && (
        <div className="mt-8 flex flex-col gap-3">
          {photos.map((photo) =>
            photo.url ? (
              <figure key={photo.id} className="flex flex-col gap-1">
                {/* Signed, short-lived and different every render, so the image
                    optimiser would cache a key that is stale before it is used. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={photo.roomLabel ?? listing.address_line}
                  className="w-full rounded-md"
                />
                {(photo.roomLabel || photo.isVirtuallyStaged) && (
                  <figcaption className="text-xs text-black/60 dark:text-white/50">
                    {photo.roomLabel}
                    {photo.roomLabel && photo.isVirtuallyStaged && " · "}
                    {/* K6: stated wherever the photograph appears. */}
                    {photo.isVirtuallyStaged && "Sanal döşenmiş"}
                  </figcaption>
                )}
              </figure>
            ) : null,
          )}
        </div>
      )}

      {specs.length > 0 && (
        <dl className="mt-8 flex flex-wrap gap-x-8 gap-y-3">
          {specs.map((spec) => (
            <div key={spec.label}>
              <dt className="text-xs uppercase tracking-wide text-black/60 dark:text-white/60">
                {spec.label}
              </dt>
              <dd className="text-sm font-medium">{spec.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {copy && (
        <div className="mt-8 flex flex-col gap-4 text-[15px] leading-relaxed">
          {copy.body.split(/\n{2,}/).map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>
      )}

      {/* K7: printed verbatim, exactly as the agent entered it. */}
      {disclosureBlock && (
        <footer className="mt-12 border-t border-black/10 pt-6 dark:border-white/15">
          <p className="whitespace-pre-wrap text-xs text-black/55 dark:text-white/55">
            {disclosureBlock}
          </p>
        </footer>
      )}
    </main>
  );
}
