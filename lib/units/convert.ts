/**
 * Area is stored in square metres, always (section 5). An imperial user types
 * square feet, this converts, the database holds metres. Two units never sit
 * side by side in a row, so no reader ever has to ask which one a number is in.
 *
 * Every conversion in the codebase goes through this file (section 8).
 */

export type UnitPreference = "metric" | "imperial";
export type AreaUnit = "sqm" | "sqft" | "acre" | "hectare";

/** Exact definitions, not approximations: 1 ft = 0.3048 m by definition. */
const SQM_PER: Readonly<Record<AreaUnit, number>> = {
  sqm: 1,
  sqft: 0.09290304,
  acre: 4046.8564224,
  hectare: 10000,
};

/**
 * Turkish does not pluralise a noun after a number, so there is no "acres"
 * form to choose between: it is "5 acre" the way it is "5 ev".
 */
const LABEL: Readonly<Record<AreaUnit, string>> = {
  sqm: "m²",
  sqft: "ft²",
  acre: "acre",
  hectare: "ha",
};

/** Display precision. Lots in acres or hectares need decimals; rooms do not. */
const DECIMALS: Readonly<Record<AreaUnit, number>> = {
  sqm: 0,
  sqft: 0,
  acre: 2,
  hectare: 2,
};

export function toSqm(value: number, unit: AreaUnit): number {
  return value * SQM_PER[unit];
}

export function fromSqm(sqm: number, unit: AreaUnit): number {
  return sqm / SQM_PER[unit];
}

/** The unit an agent enters and reads interior area in. */
export function interiorUnit(preference: UnitPreference): AreaUnit {
  return preference === "imperial" ? "sqft" : "sqm";
}

/**
 * Lots switch unit once they get big: a quarter-acre plot reads badly in square
 * feet, and a two-hectare one reads badly in square metres. Thresholds are a
 * quarter acre and one hectare, which is roughly where each market stops
 * quoting the smaller unit.
 */
export function lotUnit(sqm: number, preference: UnitPreference): AreaUnit {
  if (preference === "imperial") {
    return sqm >= SQM_PER.acre / 4 ? "acre" : "sqft";
  }
  return sqm >= SQM_PER.hectare ? "hectare" : "sqm";
}

export function formatArea(
  sqm: number,
  unit: AreaUnit,
  locale = "tr-TR",
): string {
  const decimals = DECIMALS[unit];
  // Up to the unit's precision, and no trailing zeros: "5 acre" and "2,4 ha",
  // not "5,00 acre" and "2,40 ha". Generated copy reproduces this string
  // exactly, so padding here showed up inside the copy itself.
  const value = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(fromSqm(sqm, unit));

  return `${value} ${LABEL[unit]}`;
}

export function formatInteriorArea(
  sqm: number,
  preference: UnitPreference,
  locale = "tr-TR",
): string {
  return formatArea(sqm, interiorUnit(preference), locale);
}

export function formatLotArea(
  sqm: number,
  preference: UnitPreference,
  locale = "tr-TR",
): string {
  return formatArea(sqm, lotUnit(sqm, preference), locale);
}

export type AreaParseResult =
  | { readonly ok: true; readonly sqm: number }
  | { readonly ok: false; readonly reason: "empty" | "not_a_number" | "out_of_range" };

/** Upper bound catches a fat-fingered extra digit, not a real property. */
const MAX_SQM = 100_000_000;

/**
 * Reads an area the way a Turkish user writes it: "," is the decimal
 * separator and "." groups thousands, matching parseMoney and section 8.
 *
 * This is not cosmetic. Under the English rule "0,25" lost its comma and
 * became 25 — and the hint beside the field asks for exactly that value, so
 * a hundredfold error sat one keystroke behind the placeholder.
 */
export function parseArea(input: string, unit: AreaUnit): AreaParseResult {
  const cleaned = input.replace(/\s/g, "");
  if (cleaned === "") return { ok: false, reason: "empty" };
  if (!/^(\d{1,3}(\.\d{3})*|\d+)(,\d+)?$/.test(cleaned)) {
    return { ok: false, reason: "not_a_number" };
  }

  const sqm = toSqm(Number(cleaned.replace(/\./g, "").replace(",", ".")), unit);
  if (sqm <= 0 || sqm > MAX_SQM) return { ok: false, reason: "out_of_range" };

  return { ok: true, sqm };
}
