import "server-only";

import {
  isFeatureCategory,
  type CatalogFeature,
  type FeatureValueType,
  type SelectedFeature,
} from "@/lib/listings/features";
import { attentionNote, notePointsAtListing } from "@/lib/ai/attention";
import {
  FINDING_CATEGORIES,
  type Finding,
  type FindingCategory,
} from "@/lib/ai/standards-schema";
import type { ListingFormInput } from "@/lib/listings/form";
import { toInputValue } from "@/lib/money/format";
import { orderPhotos, type PhotoView } from "@/lib/photos/sets";
import { PHOTO_BUCKET } from "@/lib/photos/upload-limits";
import { createClient } from "@/lib/supabase/server";
import {
  fromSqm,
  interiorUnit,
  lotUnit,
  type UnitPreference,
} from "@/lib/units/convert";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/** Long enough to browse the page, short enough that a copied URL goes stale. */
const PHOTO_URL_TTL_SECONDS = 600;

function toValueType(value: string): FeatureValueType {
  return value === "number" || value === "enum" ? value : "none";
}

export async function loadCatalog(
  supabase: ServerClient,
): Promise<CatalogFeature[]> {
  const { data } = await supabase
    .from("feature_catalog")
    .select("id, slug, label, category, value_type, value_unit, value_options")
    .eq("active", true)
    .order("label");

  return (data ?? [])
    .filter((row) => isFeatureCategory(row.category))
    .map((row) => ({
      id: row.id,
      slug: row.slug,
      label: row.label,
      category: row.category,
      valueType: toValueType(row.value_type),
      valueUnit: row.value_unit,
      valueOptions: row.value_options,
    }));
}

export async function loadSelectedFeatures(
  supabase: ServerClient,
  listingId: string,
): Promise<SelectedFeature[]> {
  const { data } = await supabase
    .from("listing_features")
    .select("feature_id, value_numeric, value_option")
    .eq("listing_id", listingId);

  return (data ?? []).map((row) => ({
    featureId: row.feature_id,
    valueNumeric: row.value_numeric,
    valueOption: row.value_option,
  }));
}

/**
 * Photos with a signed URL each, in the order the portal set uses: front
 * exterior first (K5), then the agent's own order.
 *
 * The URLs are short-lived and minted per request, which is also what keeps a
 * replaced photo from being served from a cached address.
 */
export async function loadListingPhotos(
  supabase: ServerClient,
  listingId: string,
): Promise<PhotoView[]> {
  const { data } = await supabase
    .from("listing_photos")
    .select(
      "id, storage_path, sort_order, created_at, is_front_exterior, third_party_virtually_staged, room_label",
    )
    .eq("listing_id", listingId);

  const ordered = orderPhotos(
    (data ?? []).map((row) => ({
      id: row.id,
      storagePath: row.storage_path,
      sortOrder: row.sort_order,
      createdAt: row.created_at,
      isFrontExterior: row.is_front_exterior,
      isVirtuallyStaged: row.third_party_virtually_staged,
      roomLabel: row.room_label,
    })),
  );

  return Promise.all(
    ordered.map(async (photo) => {
      const { data: signed } = await supabase.storage
        .from(PHOTO_BUCKET)
        .createSignedUrl(photo.storagePath, PHOTO_URL_TTL_SECONDS);

      return {
        id: photo.id,
        url: signed?.signedUrl ?? null,
        roomLabel: photo.roomLabel,
        isFrontExterior: photo.isFrontExterior,
        isVirtuallyStaged: photo.isVirtuallyStaged,
      };
    }),
  );
}

export type SavedDescription = {
  body: string;
  version: number;
  needsAttention: boolean;
  /** Section 6.4. Spans to mark inline, and the one sentence that goes with them. */
  attentionExcerpts: string[];
  attentionNote: string | null;
  attentionPointsAtListing: boolean;
};

/**
 * The newest stored listing description, if one has been generated.
 *
 * Versions accumulate rather than replace (section 5), so "newest" is the one
 * with the highest version. content is jsonb, so its shape is narrowed here
 * rather than asserted — a row written by an older shape of the code should
 * read as absent, not crash the page.
 */
export async function loadLatestDescription(
  supabase: ServerClient,
  listingId: string,
): Promise<SavedDescription | null> {
  const { data } = await supabase
    .from("assets")
    .select("content, version, needs_attention, review_id")
    .eq("listing_id", listingId)
    .eq("type", "listing_description")
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!data) return null;

  const content = data.content;
  if (
    typeof content !== "object" ||
    content === null ||
    Array.isArray(content) ||
    typeof content.body !== "string"
  ) {
    return null;
  }

  const base = {
    body: content.body,
    version: data.version,
    needsAttention: data.needs_attention,
    attentionExcerpts: [] as string[],
    attentionNote: null as string | null,
    attentionPointsAtListing: false,
  };

  // Only the rare path reads findings, and only its own review's (section 6.4).
  if (!data.needs_attention) return base;

  const { data: rows } = await supabase
    .from("standards_findings")
    .select("category, severity, excerpt, explanation, suggestion")
    .eq("review_id", data.review_id)
    .eq("severity", "block");

  const findings: Finding[] = (rows ?? [])
    .filter((row): row is typeof row & { category: FindingCategory } =>
      (FINDING_CATEGORIES as readonly string[]).includes(row.category),
    )
    .map((row) => ({
      category: row.category,
      severity: "block" as const,
      excerpt: row.excerpt,
      explanation: row.explanation,
      suggestion: row.suggestion,
    }));

  if (findings.length === 0) return base;

  return {
    ...base,
    attentionExcerpts: findings.map((finding) => finding.excerpt),
    attentionNote: attentionNote(findings),
    attentionPointsAtListing: notePointsAtListing(findings),
  };
}

/**
 * Rounds off the noise a unit conversion leaves behind so the field shows
 * "1000" rather than "1000.0000000000001", and parses back to the same stored
 * value. Metres in, metres out; only the display unit changes.
 */
function plainNumber(value: number, decimals = 2): string {
  return String(Number(value.toFixed(decimals)));
}

export type ListingRow = {
  country_code: string;
  admin_area: string | null;
  locality: string;
  postal_code: string | null;
  address_line: string;
  property_type: string;
  beds: number | null;
  baths: number | null;
  rooms: number | null;
  area_sqm: number | null;
  lot_sqm: number | null;
  year_built: number | null;
  price_minor_units: number | null;
  currency_code: string;
  portal_reference: string | null;
  status: string;
};

/** Database row to the strings the form field expects. */
export function toFormValues(
  listing: ListingRow,
  unitPreference: UnitPreference,
): ListingFormInput {
  const lotDisplayUnit =
    listing.lot_sqm === null ? interiorUnit(unitPreference) : lotUnit(listing.lot_sqm, unitPreference);

  return {
    countryCode: listing.country_code,
    adminArea: listing.admin_area ?? "",
    locality: listing.locality,
    postalCode: listing.postal_code ?? "",
    addressLine: listing.address_line,
    propertyType: listing.property_type,
    beds: listing.beds === null ? "" : String(listing.beds),
    baths: listing.baths === null ? "" : String(listing.baths),
    rooms: listing.rooms === null ? "" : String(listing.rooms),
    area:
      listing.area_sqm === null
        ? ""
        : plainNumber(fromSqm(listing.area_sqm, interiorUnit(unitPreference))),
    lot:
      listing.lot_sqm === null
        ? ""
        : plainNumber(fromSqm(listing.lot_sqm, lotDisplayUnit), 4),
    lotUnit: lotDisplayUnit,
    yearBuilt: listing.year_built === null ? "" : String(listing.year_built),
    price:
      listing.price_minor_units === null
        ? ""
        : toInputValue(listing.price_minor_units, listing.currency_code),
    currencyCode: listing.currency_code,
    portalReference: listing.portal_reference ?? "",
    status: listing.status,
  };
}
