import "server-only";

import { BRAND_BUCKET } from "@/lib/brand/assets";
import type { createClient } from "@/lib/supabase/server";

import { buildListingContext, type ListingContext } from "./context";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

export type LoadContextResult =
  | { ok: true; context: ListingContext }
  | { ok: false; reason: "not_found" | "missing_agent" | "missing_disclosure" };

/**
 * A logo is only ever used to render something, never to write copy, so an
 * hour is longer than any single generation run needs and short enough that a
 * URL which escapes stops working.
 */
const LOGO_URL_TTL_SECONDS = 3600;

/**
 * Gathers everything an output is written from into one object (section 7.1).
 *
 * Reads are separate queries joined in memory rather than one embedded select.
 * The catalog is small, and a hand-joined result is a shape this file controls
 * — worth more here than saving a round trip, because whatever comes out of
 * this function is the entire world a prompt gets to see.
 */
export async function loadListingContext(
  supabase: ServerClient,
  listingId: string,
  agentId: string,
): Promise<LoadContextResult> {
  const [
    { data: listing },
    { data: featureRows },
    { data: photos },
    { data: agent },
    { data: disclosure },
    { data: brand },
  ] = await Promise.all([
    supabase
      .from("listings")
      .select(
        "country_code, admin_area, locality, postal_code, address_line, property_type, listing_kind, beds, baths, rooms, area_sqm, lot_sqm, year_built, price_minor_units, monthly_dues_minor_units, deposit_minor_units, currency_code",
      )
      .eq("id", listingId)
      .maybeSingle(),
    supabase
      .from("listing_features")
      .select("feature_id, value_numeric, value_option, extent, position, orientation")
      .eq("listing_id", listingId),
    supabase
      .from("listing_photos")
      .select("room_label, third_party_virtually_staged, sort_order, created_at")
      .eq("listing_id", listingId)
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("agents")
      .select("full_name, phone, unit_preference")
      .eq("id", agentId)
      .maybeSingle(),
    supabase
      .from("agent_disclosures")
      .select("rendered_block")
      .eq("agent_id", agentId)
      .maybeSingle(),
    supabase
      .from("brand_kits")
      .select("primary_color, secondary_color, logo_path")
      .eq("agent_id", agentId)
      .maybeSingle(),
  ]);

  // RLS already limits the listing to its owner, so an empty result is either
  // someone else's listing or none at all. Both are "not found" from here.
  if (!listing) return { ok: false, reason: "not_found" };
  if (!agent) return { ok: false, reason: "missing_agent" };

  const selected = featureRows ?? [];

  // Only the catalog rows this listing actually uses. The catalog is the
  // authority on what a feature is called and what shape its value takes;
  // listing_features holds the value and nothing else.
  const catalogIds = selected.map((row) => row.feature_id);
  const { data: catalog } = catalogIds.length
    ? await supabase
        .from("feature_catalog")
        .select("id, slug, label, category, value_type, value_unit")
        .in("id", catalogIds)
    : { data: [] };

  const byId = new Map((catalog ?? []).map((entry) => [entry.id, entry]));

  const features = selected.flatMap((row) => {
    const entry = byId.get(row.feature_id);
    if (!entry) return [];
    return [
      {
        slug: entry.slug,
        label: entry.label,
        category: entry.category,
        value_type: entry.value_type,
        value_unit: entry.value_unit,
        value_numeric: row.value_numeric,
        value_option: row.value_option,
        extent: row.extent,
        position: row.position,
        orientation: row.orientation,
      },
    ];
  });

  let logoUrl: string | null = null;
  if (brand?.logo_path) {
    const { data: signed } = await supabase.storage
      .from(BRAND_BUCKET)
      .createSignedUrl(brand.logo_path, LOGO_URL_TTL_SECONDS);
    logoUrl = signed?.signedUrl ?? null;
  }

  return buildListingContext({
    listing,
    features,
    photos: photos ?? [],
    agent,
    // K7 is decided in buildListingContext, not here, so every caller gets the
    // same refusal for the same reason (section 7.5).
    disclosureBlock: disclosure?.rendered_block ?? null,
    brand: brand
      ? {
          primary_color: brand.primary_color,
          secondary_color: brand.secondary_color,
          logo_url: logoUrl,
        }
      : null,
  });
}
