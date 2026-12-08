/**
 * Turns what someone typed into the row the database will accept.
 *
 * Pure: no database, no auth, no React. The server action does the parts that
 * need a connection, and this file does every judgement call about a value —
 * which is why the awkward cases (square feet, three-decimal currencies, an
 * empty optional field) are testable without a network.
 *
 * Two conversions live here and nowhere else in the listing path: area comes
 * in as the agent's unit and leaves as square metres, and price comes in as a
 * typed decimal and leaves as integer minor units.
 */

import { COUNTRY_CODES } from "@/lib/geo/countries";
import { isSupportedCurrency, parseMoney } from "@/lib/money/format";
import {
  interiorUnit,
  parseArea,
  type AreaUnit,
  type UnitPreference,
} from "@/lib/units/convert";

export const PROPERTY_TYPES = [
  "apartment",
  "house",
  "villa",
  "duplex",
  "condo",
  "summer_house",
  "townhouse",
  "land",
  "commercial",
] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

export const PROPERTY_TYPE_LABELS: Readonly<Record<PropertyType, string>> = {
  // Turkish listing categories. Migration 0022 added villa, summer_house and
  // duplex, which the enum had no slot for; the six that came before stay,
  // because narrowing a check constraint means deciding what happens to the
  // rows that no longer pass it.
  //
  // "duplex" is the Turkish dubleks — one dwelling over two floors — not the
  // North American duplex, which is two dwellings in one building. Same slug,
  // different thing; the label is what settles it.
  apartment: "Daire",
  house: "Müstakil ev",
  villa: "Villa",
  duplex: "Dubleks",
  condo: "Rezidans",
  summer_house: "Yazlık",
  townhouse: "Sıra ev",
  land: "Arsa",
  commercial: "İşyeri",
};

/**
 * Satılık or kiralık. Two values rather than a free field because this is what
 * decides whether `price_minor_units` is an asking price or a month's rent
 * (migration 0026), and a reader that cannot enumerate the cases cannot be
 * sure it has handled them.
 */
export const LISTING_KINDS = ["sale", "rent"] as const;
export type ListingKind = (typeof LISTING_KINDS)[number];

export const LISTING_KIND_LABELS: Readonly<Record<ListingKind, string>> = {
  sale: "Satılık",
  rent: "Kiralık",
};

/** What the price field is called, which is the whole difference on screen. */
export const PRICE_LABELS: Readonly<Record<ListingKind, string>> = {
  sale: "Fiyat",
  rent: "Aylık kira",
};

export const LISTING_STATUSES = ["draft", "active", "pending", "sold"] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export const LISTING_STATUS_LABELS: Readonly<Record<ListingStatus, string>> = {
  draft: "Taslak",
  active: "Yayında",
  pending: "Rezerve",
  sold: "Satıldı",
};

/**
 * The same four states, read against what the listing was. A rental that has
 * gone is kiralandı, not satıldı, and an agent reading "Satıldı" on a rental
 * reads a mistake rather than a status.
 *
 * Only the last one differs, so this is a lookup with one exception rather
 * than a second table that has to be kept level with the first.
 */
export function listingStatusLabel(
  status: ListingStatus,
  kind: ListingKind,
): string {
  if (status === "sold" && kind === "rent") return "Kiralandı";
  return LISTING_STATUS_LABELS[status];
}

/** Units a lot can be entered in. Interior area follows the agent's setting. */
export const LOT_UNITS = ["sqm", "sqft", "acre", "hectare"] as const;

export const LOT_UNIT_LABELS: Readonly<Record<AreaUnit, string>> = {
  sqm: "m²",
  sqft: "ft²",
  acre: "akre",
  hectare: "hektar",
};

/** Shared with the form so an input cannot post more than the column takes. */
export const MAX_LENGTHS = {
  addressLine: 200,
  locality: 100,
  adminArea: 100,
  postalCode: 20,
  portalReference: 60,
} as const;

export const MIN_YEAR_BUILT = 1000;
export const MAX_YEAR_BUILT = 2100;

/** Field names as they appear in the form. */
export type ListingFormInput = {
  countryCode: string;
  adminArea: string;
  locality: string;
  postalCode: string;
  addressLine: string;
  propertyType: string;
  listingKind: string;
  beds: string;
  baths: string;
  rooms: string;
  area: string;
  lot: string;
  lotUnit: string;
  yearBuilt: string;
  price: string;
  monthlyDues: string;
  deposit: string;
  currencyCode: string;
  portalReference: string;
  status: string;
};

/** Column names, because this object is handed straight to the insert. */
export type ListingValues = {
  country_code: string;
  admin_area: string | null;
  locality: string;
  postal_code: string | null;
  address_line: string;
  property_type: PropertyType;
  listing_kind: ListingKind;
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
  portal_reference: string | null;
  status: ListingStatus;
};

export type ListingParseResult =
  | { ok: true; values: ListingValues }
  | { ok: false; errors: Readonly<Record<string, string>> };

function isPropertyType(value: string): value is PropertyType {
  return (PROPERTY_TYPES as readonly string[]).includes(value);
}

export function isListingStatus(value: string): value is ListingStatus {
  return (LISTING_STATUSES as readonly string[]).includes(value);
}

function isListingKind(value: string): value is ListingKind {
  return (LISTING_KINDS as readonly string[]).includes(value);
}

function isLotUnit(value: string): value is AreaUnit {
  return (LOT_UNITS as readonly string[]).includes(value);
}

/**
 * Counts of rooms, beds and baths. Decimal on purpose: a half bath is a real
 * thing in some markets and rounding it away changes the listing.
 */
function parseCount(input: string): number | null | "invalid" {
  const cleaned = input.trim();
  if (cleaned === "") return null;
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return "invalid";

  const value = Number(cleaned);
  if (value < 0 || value > 100) return "invalid";
  return value;
}

export function parseListingForm(
  input: ListingFormInput,
  context: { unitPreference: UnitPreference },
): ListingParseResult {
  const errors: Record<string, string> = {};

  const countryCode = input.countryCode.trim().toUpperCase();
  if (!COUNTRY_CODES.has(countryCode)) {
    errors.countryCode = "Mülkün bulunduğu ülkeyi seçin.";
  }

  const addressLine = input.addressLine.trim();
  if (addressLine === "") {
    errors.addressLine = "Açık adresi girin.";
  } else if (addressLine.length > MAX_LENGTHS.addressLine) {
    errors.addressLine = `Keep this under ${MAX_LENGTHS.addressLine} characters.`;
  }

  const locality = input.locality.trim();
  if (locality === "") {
    errors.locality = "İlçe veya şehri girin.";
  } else if (locality.length > MAX_LENGTHS.locality) {
    errors.locality = `Keep this under ${MAX_LENGTHS.locality} characters.`;
  }

  const adminArea = input.adminArea.trim();
  if (adminArea.length > MAX_LENGTHS.adminArea) {
    errors.adminArea = `Keep this under ${MAX_LENGTHS.adminArea} characters.`;
  }

  const postalCode = input.postalCode.trim();
  if (postalCode.length > MAX_LENGTHS.postalCode) {
    errors.postalCode = `Keep this under ${MAX_LENGTHS.postalCode} characters.`;
  }

  const portalReference = input.portalReference.trim();
  if (portalReference.length > MAX_LENGTHS.portalReference) {
    errors.portalReference = `Keep this under ${MAX_LENGTHS.portalReference} characters.`;
  }

  const propertyType = input.propertyType.trim();
  if (!isPropertyType(propertyType)) {
    errors.propertyType = "Bir mülk tipi seçin.";
  }

  const listingKind =
    input.listingKind.trim() === "" ? "sale" : input.listingKind.trim();
  if (!isListingKind(listingKind)) {
    errors.listingKind = "Satılık mı kiralık mı, seçin.";
  }

  const status = input.status.trim() === "" ? "draft" : input.status.trim();
  if (!isListingStatus(status)) {
    errors.status = "Bir durum seçin.";
  }

  const currencyCode = input.currencyCode.trim().toUpperCase();
  if (!isSupportedCurrency(currencyCode)) {
    errors.currencyCode = "Fiyatın para birimini seçin.";
  }

  const counts: Record<"beds" | "baths" | "rooms", number | null> = {
    beds: null,
    baths: null,
    rooms: null,
  };
  for (const field of ["beds", "baths", "rooms"] as const) {
    const parsed = parseCount(input[field]);
    if (parsed === "invalid") {
      errors[field] = "0 ile 100 arasında bir sayı girin.";
    } else {
      counts[field] = parsed;
    }
  }

  // Interior area is entered in the agent's own unit and stored in metres.
  let areaSqm: number | null = null;
  if (input.area.trim() !== "") {
    const parsed = parseArea(input.area, interiorUnit(context.unitPreference));
    if (parsed.ok) {
      areaSqm = parsed.sqm;
    } else {
      errors.area =
        parsed.reason === "out_of_range"
          ? "Bu alan yanlış yazılmış görünüyor. Rakamları kontrol edin."
          : "Bir sayı girin, örneğin 120.";
    }
  }

  // A lot carries its own unit: quoting two hectares in square feet is
  // technically fine and completely unreadable.
  let lotSqm: number | null = null;
  const lotUnit = input.lotUnit.trim();
  if (input.lot.trim() !== "") {
    if (!isLotUnit(lotUnit)) {
      errors.lot = "Arsanın ölçü birimini seçin.";
    } else {
      const parsed = parseArea(input.lot, lotUnit);
      if (parsed.ok) {
        lotSqm = parsed.sqm;
      } else {
        errors.lot =
          parsed.reason === "out_of_range"
            ? "Bu arsa alanı yanlış yazılmış görünüyor. Rakamları kontrol edin."
            : "Bir sayı girin, örneğin 0,25.";
      }
    }
  }

  let yearBuilt: number | null = null;
  const yearInput = input.yearBuilt.trim();
  if (yearInput !== "") {
    if (!/^\d{1,4}$/.test(yearInput)) {
      errors.yearBuilt = "Dört haneli bir yıl girin.";
    } else {
      const value = Number(yearInput);
      if (value < MIN_YEAR_BUILT || value > MAX_YEAR_BUILT) {
        errors.yearBuilt = `Use a year between ${MIN_YEAR_BUILT} and ${MAX_YEAR_BUILT}.`;
      } else {
        yearBuilt = value;
      }
    }
  }

  // Price is parsed against its currency, so the number of decimals allowed
  // is the currency's own: none for JPY, three for KWD.
  let priceMinorUnits: number | null = null;
  if (input.price.trim() !== "" && !errors.currencyCode) {
    const parsed = parseMoney(input.price, currencyCode);
    if (parsed.ok) {
      priceMinorUnits = parsed.minorUnits;
    } else if (parsed.reason === "too_many_decimals") {
      errors.price =
        parsed.allowedDecimals === 0
          ? `${currencyCode} fiyatlarında kuruş hanesi yoktur.`
          : `${currencyCode} fiyatlarında en fazla ${parsed.allowedDecimals} ondalık hane olabilir.`;
    } else if (parsed.reason === "too_large") {
      errors.price = "Bu fiyat fazla büyük. Rakamları kontrol edin.";
    } else {
      errors.price = "Bir sayı girin, örneğin 8.750.000 ya da 8750000.";
    }
  }

  // Aidat, in the same currency as the price — a service charge billed in some
  // other currency is not a case this product has, so there is no second
  // currency field to disagree with the first one. Left blank it stays null,
  // and null is not zero: a listing that recorded no service charge must
  // produce text that says nothing about one, where 0 would invite "aidat yok"
  // (K2).
  let monthlyDuesMinorUnits: number | null = null;
  if (input.monthlyDues.trim() !== "" && !errors.currencyCode) {
    const parsed = parseMoney(input.monthlyDues, currencyCode);
    if (parsed.ok) {
      monthlyDuesMinorUnits = parsed.minorUnits;
    } else if (parsed.reason === "too_many_decimals") {
      errors.monthlyDues =
        parsed.allowedDecimals === 0
          ? `${currencyCode} tutarlarında kuruş hanesi yoktur.`
          : `${currencyCode} tutarlarında en fazla ${parsed.allowedDecimals} ondalık hane olabilir.`;
    } else if (parsed.reason === "too_large") {
      errors.monthlyDues = "Bu aidat fazla büyük. Rakamları kontrol edin.";
    } else {
      errors.monthlyDues = "Bir sayı girin, örneğin 1.750 ya da 1750.";
    }
  }

  // Depozito, on the same terms as aidat: the listing's own currency, and
  // blank stays null rather than becoming zero. The difference matters more
  // here than anywhere — "depozito istenmiyor" is a real claim in this market
  // and nobody made it (K2).
  //
  // Only a rental has one. Entered against a sale it is dropped rather than
  // rejected: the form does not show the field, so a value here means the
  // kind was changed after it was typed, and the honest reading of that is
  // that the deposit no longer applies.
  let depositMinorUnits: number | null = null;
  if (
    listingKind === "rent" &&
    input.deposit.trim() !== "" &&
    !errors.currencyCode
  ) {
    const parsed = parseMoney(input.deposit, currencyCode);
    if (parsed.ok) {
      depositMinorUnits = parsed.minorUnits;
    } else if (parsed.reason === "too_many_decimals") {
      errors.deposit =
        parsed.allowedDecimals === 0
          ? `${currencyCode} tutarlarında kuruş hanesi yoktur.`
          : `${currencyCode} tutarlarında en fazla ${parsed.allowedDecimals} ondalık hane olabilir.`;
    } else if (parsed.reason === "too_large") {
      errors.deposit = "Bu depozito fazla büyük. Rakamları kontrol edin.";
    } else {
      errors.deposit = "Bir sayı girin, örneğin 60.000 ya da 60000.";
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  // Every field was checked above; the guards narrow the union types.
  if (
    !isPropertyType(propertyType) ||
    !isListingStatus(status) ||
    !isListingKind(listingKind)
  ) {
    return { ok: false, errors: { propertyType: "Bir mülk tipi seçin." } };
  }

  return {
    ok: true,
    values: {
      country_code: countryCode,
      admin_area: adminArea === "" ? null : adminArea,
      locality,
      postal_code: postalCode === "" ? null : postalCode,
      address_line: addressLine,
      property_type: propertyType,
      listing_kind: listingKind,
      beds: counts.beds,
      baths: counts.baths,
      rooms: counts.rooms,
      area_sqm: areaSqm,
      lot_sqm: lotSqm,
      year_built: yearBuilt,
      price_minor_units: priceMinorUnits,
      monthly_dues_minor_units: monthlyDuesMinorUnits,
      deposit_minor_units: depositMinorUnits,
      currency_code: currencyCode,
      portal_reference: portalReference === "" ? null : portalReference,
      status,
    },
  };
}
