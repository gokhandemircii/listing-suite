import "server-only";

import {
  isFeatureCategory,
  type CatalogFeature,
  type FeatureValueType,
  type SelectedFeature,
} from "@/lib/listings/features";
import type { ListingFormInput } from "@/lib/listings/form";
import { toInputValue } from "@/lib/money/format";
import { createClient } from "@/lib/supabase/server";
import {
  fromSqm,
  interiorUnit,
  lotUnit,
  type UnitPreference,
} from "@/lib/units/convert";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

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
