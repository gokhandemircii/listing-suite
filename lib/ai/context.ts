/**
 * The single object every output is written from (section 7.1).
 *
 * Nothing reaches a prompt that is not in here, which is what makes K2
 * checkable: /lib/ai/verify.ts compares a generated sentence against this
 * object, and a claim with no counterpart is an invented one.
 *
 * Pure module — no database, no Anthropic client. The loading side is
 * ./load-context.ts, which is server-only; keeping the assembly here means the
 * awkward parts (a feature with a value, a currency with three decimals, an
 * agent working in feet) are testable without either.
 */

import {
  formatInteriorArea,
  formatLotArea,
  type UnitPreference,
} from "@/lib/units/convert";
import { formatPrice } from "@/lib/money/format";
import { humanizeOption, unitLabel } from "@/lib/listings/features";
import type { ListingKind, PropertyType } from "@/lib/listings/form";
import {
  describeQualifiers,
  recordedQualifiers,
  type Qualifiers,
} from "@/lib/listings/qualifiers";

export type ContextFeatureValue =
  | { kind: "number"; amount: number; unit?: string }
  | { kind: "enum"; option: string };

export type ContextFeature = {
  slug: string;
  label: string;
  category: string;
  /** Present only when the catalog entry defines one. */
  value?: ContextFeatureValue;
  /**
   * Where it is, how far it goes, which way it faces — present only for what
   * the agent recorded. A missing kind is one the copy must not mention.
   */
  qualifiers?: Qualifiers;
};

export type ListingContext = {
  address: {
    countryCode: string;
    adminArea?: string;
    locality: string;
    postalCode?: string;
    line: string;
  };
  propertyType: PropertyType;
  /**
   * Satılık or kiralık. It decides what `price` means and what the copy is
   * allowed to call it, so it is a fact about the listing rather than a
   * presentation choice.
   */
  listingKind: ListingKind;
  specs: {
    beds?: number;
    baths?: number;
    rooms?: number;
    /** Canonical. The presentation unit is carried separately. */
    areaSqm?: number;
    lotSqm?: number;
    yearBuilt?: number;
  };
  unitPreference: UnitPreference;
  price?: { minorUnits: number; currencyCode: string };
  /** Aidat. Same currency as the price; absent means it was never recorded. */
  monthlyDues?: { minorUnits: number; currencyCode: string };
  /** Depozito. Rentals only, and absent means it was never recorded. */
  deposit?: { minorUnits: number; currencyCode: string };
  features: ContextFeature[];
  photos: { roomLabel?: string; isVirtuallyStaged: boolean }[];
  agent: { name: string; phone?: string };
  /**
   * K7. Printed under the output verbatim, in code, AFTER generation. It is
   * carried here so one object holds everything an output needs — not so a
   * model can improve it. `promptFacts` below is what a model actually sees,
   * and this field is not in it.
   */
  disclosureBlock: string;
  brand?: { primaryColor: string; secondaryColor: string; logoUrl?: string };
};

// --- Assembly ----------------------------------------------------------------

/** Rows as they come out of the database, before any judgement is applied. */
export type ContextSources = {
  listing: {
    country_code: string;
    admin_area: string | null;
    locality: string;
    postal_code: string | null;
    address_line: string;
    property_type: string;
    listing_kind: string;
    beds: number | null;
    baths: number | null;
    rooms: number | null;
    area_sqm: number | null;
    lot_sqm: number | null;
    year_built: number | null;
    price_minor_units: number | null;
    monthly_dues_minor_units: number | null;
    deposit_minor_units: number | null;
    currency_code: string;
  };
  features: {
    slug: string;
    label: string;
    category: string;
    value_type: string;
    value_unit: string | null;
    value_numeric: number | null;
    value_option: string | null;
    extent: string | null;
    position: string | null;
    orientation: string | null;
  }[];
  photos: {
    room_label: string | null;
    third_party_virtually_staged: boolean;
  }[];
  agent: { full_name: string; phone: string | null; unit_preference: string };
  disclosureBlock: string | null;
  brand: {
    primary_color: string | null;
    secondary_color: string | null;
    logo_url: string | null;
  } | null;
};

export type ContextResult =
  | { ok: true; context: ListingContext }
  | { ok: false; reason: "missing_disclosure" };

const PROPERTY_TYPES = new Set([
  "house",
  "apartment",
  "condo",
  "townhouse",
  "land",
  "commercial",
  "villa",
  "summer_house",
  "duplex",
]);

/**
 * An unrecognised kind reads as a sale, the same way an unrecognised property
 * type reads as a house: the column is constrained, so this only fires if
 * something upstream is already wrong, and a sale written about a rental is
 * the error a reader will notice and correct.
 */
function toListingKind(value: string): ListingKind {
  return value === "rent" ? "rent" : "sale";
}

function optional(value: string | null): string | undefined {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? undefined : trimmed;
}

function optionalNumber(value: number | null): number | undefined {
  return value === null ? undefined : value;
}

/**
 * A value is carried only in the shape its catalog entry declares. The
 * trigger in migration 0005 already guarantees this, so a mismatch here means
 * something is wrong upstream — dropping the value is the safe answer, because
 * a value that does not match its type is one K2 cannot verify against.
 */
function toFeatureValue(feature: ContextSources["features"][number]):
  | ContextFeatureValue
  | undefined {
  if (feature.value_type === "number" && feature.value_numeric !== null) {
    return feature.value_unit
      ? { kind: "number", amount: feature.value_numeric, unit: feature.value_unit }
      : { kind: "number", amount: feature.value_numeric };
  }

  if (feature.value_type === "enum" && feature.value_option !== null) {
    return { kind: "enum", option: feature.value_option };
  }

  return undefined;
}

export function buildListingContext(sources: ContextSources): ContextResult {
  // K7, section 7.5: generation does not start without a disclosure block.
  // Refused here rather than in the UI so no path can route around it.
  const disclosureBlock = sources.disclosureBlock?.trim() ?? "";
  if (disclosureBlock === "") return { ok: false, reason: "missing_disclosure" };

  const { listing } = sources;

  const propertyType = PROPERTY_TYPES.has(listing.property_type)
    ? (listing.property_type as PropertyType)
    : "house";

  const unitPreference: UnitPreference =
    sources.agent.unit_preference === "imperial" ? "imperial" : "metric";

  const context: ListingContext = {
    address: {
      countryCode: listing.country_code,
      adminArea: optional(listing.admin_area),
      locality: listing.locality,
      postalCode: optional(listing.postal_code),
      line: listing.address_line,
    },
    propertyType,
    listingKind: toListingKind(listing.listing_kind),
    specs: {
      beds: optionalNumber(listing.beds),
      baths: optionalNumber(listing.baths),
      rooms: optionalNumber(listing.rooms),
      areaSqm: optionalNumber(listing.area_sqm),
      lotSqm: optionalNumber(listing.lot_sqm),
      yearBuilt: optionalNumber(listing.year_built),
    },
    unitPreference,
    features: sources.features.map((feature) => {
      const built: ContextFeature = {
        slug: feature.slug,
        label: feature.label,
        category: feature.category,
      };
      const value = toFeatureValue(feature);
      if (value) built.value = value;
      const qualifiers = recordedQualifiers(feature);
      if (Object.keys(qualifiers).length > 0) built.qualifiers = qualifiers;
      return built;
    }),
    photos: sources.photos.map((photo) => ({
      roomLabel: optional(photo.room_label),
      isVirtuallyStaged: photo.third_party_virtually_staged,
    })),
    agent: {
      name: sources.agent.full_name,
      phone: optional(sources.agent.phone),
    },
    disclosureBlock,
  };

  if (listing.price_minor_units !== null) {
    context.price = {
      minorUnits: listing.price_minor_units,
      currencyCode: listing.currency_code,
    };
  }

  if (listing.monthly_dues_minor_units !== null) {
    context.monthlyDues = {
      minorUnits: listing.monthly_dues_minor_units,
      currencyCode: listing.currency_code,
    };
  }

  // A deposit is only meaningful on a rental, and carrying one on a sale
  // would put a line in front of the model that the listing cannot support.
  if (listing.deposit_minor_units !== null && context.listingKind === "rent") {
    context.deposit = {
      minorUnits: listing.deposit_minor_units,
      currencyCode: listing.currency_code,
    };
  }

  if (sources.brand?.primary_color && sources.brand.secondary_color) {
    context.brand = {
      primaryColor: sources.brand.primary_color,
      secondaryColor: sources.brand.secondary_color,
      logoUrl: optional(sources.brand.logo_url),
    };
  }

  return { ok: true, context };
}

// --- What a model is allowed to see ------------------------------------------

/**
 * "Kapalı garaj (2 araçlık)", "Isıtma tipi: Doğalgaz", "Özel bahçe (arka
 * tarafta, güney cepheli)", "Kapalı garaj (2 araçlık; yan tarafta)".
 *
 * Every word of this is Turkish, including the unit and the option, because it
 * is what a Turkish writer is handed and what the verifier then compares the
 * copy against. Leaving "car" or "heat_pump" in here would hand a model an
 * English word in a Turkish sentence and then flag the Turkish one it wrote
 * instead as an unsupported claim.
 *
 * A qualifier the agent did not record is not mentioned at all — not as
 * "konum bilinmiyor", which a model reads as an invitation to guess.
 */
export function describeFeature(feature: ContextFeature): string {
  const where = describeQualifiers(feature.qualifiers);

  if (feature.value?.kind === "number") {
    const { amount, unit } = feature.value;
    const label = unitLabel(unit ?? null);
    const quantity = label === "" ? `${amount}` : `${amount} ${label}`;
    return where === ""
      ? `${feature.label} (${quantity})`
      : `${feature.label} (${quantity}; ${where})`;
  }

  if (feature.value?.kind === "enum") {
    const base = `${feature.label}: ${humanizeOption(feature.value.option)}`;
    return where === "" ? base : `${base} (${where})`;
  }

  return where === "" ? feature.label : `${feature.label} (${where})`;
}

export type PromptFacts = {
  address: ListingContext["address"];
  propertyType: PropertyType;
  listingKind: ListingKind;
  specs: {
    beds?: number;
    baths?: number;
    rooms?: number;
    /** Already in the agent's unit — the model never converts anything. */
    interiorArea?: string;
    lotArea?: string;
    yearBuilt?: number;
  };
  /**
   * The asking price, or a month's rent — `listingKind` says which, and the
   * renderer labels the line accordingly. One field, because it is one
   * number: see migration 0026.
   */
  price?: string;
  /** Already formatted in the listing's currency, like `price`. */
  monthlyDues?: string;
  /** Depozito, formatted the same way. Rentals only. */
  deposit?: string;
  features: string[];
  photoRooms: string[];
  hasVirtuallyStagedPhotos: boolean;
  agent: { name: string; phone?: string };
};

/**
 * The subset of the context a model is given.
 *
 * Two things are deliberately absent. `disclosureBlock`, because a model that
 * rewrites a licence number produces a wrong licence number, and it is
 * appended in code afterwards (K7). `brand`, because colours and a logo are
 * rendering material and say nothing about the property.
 *
 * Areas and prices arrive already formatted, in the agent's own unit and
 * currency. Handing a model 111.48 square metres and asking for square feet is
 * asking it to do arithmetic that /lib/units already did correctly.
 */
export function promptFacts(context: ListingContext): PromptFacts {
  const facts: PromptFacts = {
    address: context.address,
    propertyType: context.propertyType,
    listingKind: context.listingKind,
    specs: {
      beds: context.specs.beds,
      baths: context.specs.baths,
      rooms: context.specs.rooms,
      yearBuilt: context.specs.yearBuilt,
    },
    features: context.features.map(describeFeature),
    photoRooms: context.photos
      .map((photo) => photo.roomLabel)
      .filter((label): label is string => label !== undefined),
    hasVirtuallyStagedPhotos: context.photos.some(
      (photo) => photo.isVirtuallyStaged,
    ),
    agent: context.agent,
  };

  if (context.specs.areaSqm !== undefined) {
    facts.specs.interiorArea = formatInteriorArea(
      context.specs.areaSqm,
      context.unitPreference,
    );
  }

  if (context.specs.lotSqm !== undefined) {
    facts.specs.lotArea = formatLotArea(
      context.specs.lotSqm,
      context.unitPreference,
    );
  }

  if (context.price) {
    facts.price = formatPrice(context.price.minorUnits, context.price.currencyCode);
  }

  if (context.monthlyDues) {
    facts.monthlyDues = formatPrice(
      context.monthlyDues.minorUnits,
      context.monthlyDues.currencyCode,
    );
  }

  if (context.deposit) {
    facts.deposit = formatPrice(
      context.deposit.minorUnits,
      context.deposit.currencyCode,
    );
  }

  return facts;
}
