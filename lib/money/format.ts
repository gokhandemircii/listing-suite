/**
 * Money is stored as an integer count of minor units plus an ISO 4217 code
 * (section 5). Nothing here multiplies or divides a price by a power of ten in
 * floating point, because that is where money quietly goes missing:
 *
 *   19.99 * 100  -> 1998.9999999999998   truncates to $19.98
 *   8.165 * 1000 -> 8164.999999999999    truncates to 8.164 KWD
 *
 * Parsing goes through strings and BigInt; formatting hands Intl a decimal
 * string, which it accepts at arbitrary precision.
 */

import { CURRENCY_CODES } from "./currencies";

const digitsCache = new Map<string, number>();

/**
 * How many digits this currency keeps after the point. There is no "cents"
 * assumption anywhere: JPY has 0, USD has 2, KWD has 3.
 */
export function minorUnitDigits(currencyCode: string): number {
  const cached = digitsCache.get(currencyCode);
  if (cached !== undefined) return cached;

  // Always defined for style "currency"; the optional type covers the other
  // number formats. The fallback is unreachable in practice.
  const digits =
    new Intl.NumberFormat("en", {
      style: "currency",
      currency: currencyCode,
    }).resolvedOptions().maximumFractionDigits ?? 2;

  digitsCache.set(currencyCode, digits);
  return digits;
}

/**
 * Membership of the ISO 4217 list, not merely the shape of a code.
 *
 * Intl is no help here: it accepts any three ASCII letters, so "ZZZ" and
 * "XYZ" format happily and a typed currency code would reach the database
 * unchallenged. The generated list in ./currencies.ts is also what fills the
 * currency selector, so what the form offers and what this accepts cannot
 * drift apart.
 */
export function isSupportedCurrency(currencyCode: string): boolean {
  return CURRENCY_CODES.has(currencyCode);
}

export type MoneyParseFailure =
  | "empty"
  | "not_a_number"
  | "too_many_decimals"
  | "too_large";

export type MoneyParseResult =
  | { readonly ok: true; readonly minorUnits: number }
  | {
      readonly ok: false;
      readonly reason: MoneyParseFailure;
      /** Set on "too_many_decimals" so the caller can say how many are allowed. */
      readonly allowedDecimals?: number;
    };

/**
 * Reads a price the way a Turkish user types it and returns whole minor units.
 *
 * The product is Turkish (A16.11), so "," is the decimal separator and "." is
 * the thousands separator — the reverse of the English convention this started
 * with. The two cannot be left to coincide: read under the English rule,
 * "19,99" loses its comma and becomes 1999 lira, a hundredfold error with
 * nothing downstream to catch it.
 *
 * Grouping dots must separate groups of exactly three digits. That is what
 * makes "8.75" a rejection rather than a guess: it is not a well-formed number
 * under the Turkish rule, and either reading of it would be wrong for half the
 * people who typed it.
 *
 * More decimals than the currency carries is rejected rather than rounded —
 * silently turning 100,999 into 100,99 loses someone's money without telling
 * them.
 */
export function parseMoney(
  input: string,
  currencyCode: string,
): MoneyParseResult {
  // \s already covers the non-breaking space Intl emits, so a pasted
  // formatted price survives the trip back in.
  const cleaned = input.replace(/\s/g, "");
  if (cleaned === "") return { ok: false, reason: "empty" };
  if (!/^(\d{1,3}(\.\d{3})*|\d+)(,\d+)?$/.test(cleaned)) {
    return { ok: false, reason: "not_a_number" };
  }

  const digits = minorUnitDigits(currencyCode);
  const [whole = "0", fraction = ""] = cleaned.replace(/\./g, "").split(",");

  if (fraction.length > digits) {
    return { ok: false, reason: "too_many_decimals", allowedDecimals: digits };
  }

  // Concatenating the digit strings IS the minor-unit value — "19" + "99"
  // is 1999 — so no multiplication happens at all and nothing is rounded.
  const minor = Number(whole + fraction.padEnd(digits, "0"));

  // price_minor_units is bigint in Postgres but arrives here as a JS number.
  // Refuse anything that would not survive the round trip.
  if (!Number.isSafeInteger(minor)) return { ok: false, reason: "too_large" };

  return { ok: true, minorUnits: minor };
}

/**
 * Integer minor units to a plain decimal string, without floating point.
 *
 * Typed as a numeric-string template rather than plain `string` so it satisfies
 * Intl's StringNumericLiteral parameter. The assertion is narrow and true: the
 * pieces are digits, so the result is always a valid decimal.
 */
function toDecimalString(minorUnits: number, digits: number): `${number}` {
  const negative = minorUnits < 0;
  const raw = Math.abs(minorUnits).toString().padStart(digits + 1, "0");
  const whole = raw.slice(0, raw.length - digits);
  const fraction = digits > 0 ? `.${raw.slice(raw.length - digits)}` : "";
  return `${negative ? "-" : ""}${whole}${fraction}` as `${number}`;
}

/** Display form, Turkish: "₺450.000,00", "¥45.000.000", "285,750 KWD". */
export function formatMoney(
  minorUnits: number,
  currencyCode: string,
  locale = "tr-TR",
): string {
  const digits = minorUnitDigits(currencyCode);
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currencyCode,
  }).format(toDecimalString(minorUnits, digits));
}

/**
 * Display form for a PRICE, which is what a listing quotes.
 *
 * formatMoney always shows the currency full precision, which is right for an
 * amount that has minor units and wrong for a property price: no listing in
 * any market is advertised at GBP 450,000.00. A whole amount drops the
 * decimals; one that actually carries minor units keeps every digit the
 * currency has, so nothing is hidden by rounding.
 */
export function formatPrice(
  minorUnits: number,
  currencyCode: string,
  locale = "tr-TR",
): string {
  const digits = minorUnitDigits(currencyCode);
  const carriesFraction = digits > 0 && minorUnits % 10 ** digits !== 0;

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: carriesFraction ? digits : 0,
    maximumFractionDigits: digits,
  }).format(toDecimalString(minorUnits, digits));
}

/**
 * A listing's price with what it is a price FOR.
 *
 * Section 5 keeps one money column: when listing_kind is 'rent' the figure is
 * the monthly rent. A rent printed as a bare amount beside a sale price reads
 * as a sale price — 45.000 TL looks like a very cheap flat rather than a very
 * normal rent — so the cadence travels with the number everywhere it is shown
 * as plain text.
 */
export function formatListingPrice(
  minorUnits: number,
  currencyCode: string,
  listingKind: string,
  locale = "tr-TR",
): string {
  const amount = formatPrice(minorUnits, currencyCode, locale);
  return listingKind === "rent" ? `${amount} / ay` : amount;
}

/**
 * Value for a form field: no symbol, no grouping, so it parses back exactly.
 *
 * The decimal point becomes a comma, because parseMoney reads what it is
 * given under the Turkish rule. Leaving a point here would make the form's
 * own value unreadable by the form's own parser.
 */
export function toInputValue(minorUnits: number, currencyCode: string): string {
  return toDecimalString(minorUnits, minorUnitDigits(currencyCode)).replace(
    ".",
    ",",
  );
}
