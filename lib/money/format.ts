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

const digitsCache = new Map<string, number>();

/**
 * How many digits this currency keeps after the point. There is no "cents"
 * assumption anywhere: JPY has 0, USD has 2, KWD has 3.
 */
export function minorUnitDigits(currencyCode: string): number {
  const cached = digitsCache.get(currencyCode);
  if (cached !== undefined) return cached;

  const digits = new Intl.NumberFormat("en", {
    style: "currency",
    currency: currencyCode,
  }).resolvedOptions().maximumFractionDigits;

  digitsCache.set(currencyCode, digits);
  return digits;
}

export function isSupportedCurrency(currencyCode: string): boolean {
  if (!/^[A-Z]{3}$/.test(currencyCode)) return false;
  try {
    new Intl.NumberFormat("en", { style: "currency", currency: currencyCode });
    return true;
  } catch {
    return false;
  }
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
 * Reads a price the way a person types it and returns whole minor units.
 *
 * The product is English-only, so "." is the decimal point and "," is grouping.
 * More decimals than the currency carries is rejected rather than rounded —
 * silently turning 100.999 into 100.99 loses someone's money without telling
 * them.
 */
export function parseMoney(
  input: string,
  currencyCode: string,
): MoneyParseResult {
  const cleaned = input.replace(/[\s,]/g, "");
  if (cleaned === "") return { ok: false, reason: "empty" };
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return { ok: false, reason: "not_a_number" };

  const digits = minorUnitDigits(currencyCode);
  const [whole = "0", fraction = ""] = cleaned.split(".");

  if (fraction.length > digits) {
    return { ok: false, reason: "too_many_decimals", allowedDecimals: digits };
  }

  const padded = fraction.padEnd(digits, "0");
  const minor =
    BigInt(whole) * 10n ** BigInt(digits) + BigInt(padded === "" ? "0" : padded);

  // price_minor_units is bigint in Postgres, but it arrives here as a JS
  // number. Refuse anything that would not survive the round trip.
  if (minor > BigInt(Number.MAX_SAFE_INTEGER)) {
    return { ok: false, reason: "too_large" };
  }

  return { ok: true, minorUnits: Number(minor) };
}

/** Integer minor units to a plain decimal string, without floating point. */
function toDecimalString(minorUnits: number, digits: number): string {
  const negative = minorUnits < 0;
  const raw = Math.abs(minorUnits).toString().padStart(digits + 1, "0");
  const whole = raw.slice(0, raw.length - digits);
  const fraction = digits > 0 ? `.${raw.slice(raw.length - digits)}` : "";
  return `${negative ? "-" : ""}${whole}${fraction}`;
}

/** Display form: "$450,000", "¥45,000,000", "KWD 285.750". */
export function formatMoney(
  minorUnits: number,
  currencyCode: string,
  locale = "en-US",
): string {
  const digits = minorUnitDigits(currencyCode);
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currencyCode,
  }).format(toDecimalString(minorUnits, digits));
}

/** Value for a form field: no symbol, no grouping, so it parses back exactly. */
export function toInputValue(minorUnits: number, currencyCode: string): string {
  return toDecimalString(minorUnits, minorUnitDigits(currencyCode));
}
