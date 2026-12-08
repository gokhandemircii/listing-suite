import { describe, expect, it } from "vitest";

import {
  formatListingPrice,
  formatMoney,
  formatPrice,
  isSupportedCurrency,
  minorUnitDigits,
  parseMoney,
  toInputValue,
} from "./format";

describe("minorUnitDigits", () => {
  it("has no cents assumption", () => {
    expect(minorUnitDigits("USD")).toBe(2);
    expect(minorUnitDigits("EUR")).toBe(2);
    expect(minorUnitDigits("TRY")).toBe(2);
    expect(minorUnitDigits("JPY")).toBe(0);
    expect(minorUnitDigits("ISK")).toBe(0);
    expect(minorUnitDigits("KWD")).toBe(3);
    expect(minorUnitDigits("BHD")).toBe(3);
  });
});

describe("parseMoney", () => {
  it("survives the values float multiplication gets wrong", () => {
    // 19.99 * 100 is 1998.9999999999998, which truncates to 19,98.
    expect(parseMoney("19,99", "USD")).toEqual({ ok: true, minorUnits: 1999 });
    // 8.165 * 1000 is 8164.999999999999.
    expect(parseMoney("8,165", "KWD")).toEqual({ ok: true, minorUnits: 8165 });
  });

  it("reads a listing price the way it is written in Turkish", () => {
    expect(parseMoney("8.750.000", "TRY")).toEqual({
      ok: true,
      minorUnits: 875000000,
    });
    expect(parseMoney("450.000,50", "EUR")).toEqual({
      ok: true,
      minorUnits: 45000050,
    });
  });

  it("never reads the comma as grouping, which costs a factor of a hundred", () => {
    // The error this convention exists to prevent: under the English rule the
    // comma is stripped and 19,99 lira silently becomes 1.999 lira.
    expect(parseMoney("19,99", "TRY")).toEqual({ ok: true, minorUnits: 1999 });
    expect(parseMoney("8,750,000", "TRY").ok).toBe(false);
  });

  it("pads a short fraction", () => {
    expect(parseMoney("12,5", "USD")).toEqual({ ok: true, minorUnits: 1250 });
    expect(parseMoney("12,5", "KWD")).toEqual({ ok: true, minorUnits: 12500 });
  });

  it("treats a zero-decimal currency as whole units", () => {
    expect(parseMoney("45000000", "JPY")).toEqual({
      ok: true,
      minorUnits: 45000000,
    });
  });

  it("rejects more decimals than the currency carries", () => {
    // Rounding here would quietly lose money the user typed.
    expect(parseMoney("100,999", "USD")).toEqual({
      ok: false,
      reason: "too_many_decimals",
      allowedDecimals: 2,
    });
    expect(parseMoney("1000,5", "JPY")).toEqual({
      ok: false,
      reason: "too_many_decimals",
      allowedDecimals: 0,
    });
  });

  it("rejects junk rather than guessing", () => {
    expect(parseMoney("", "USD").ok).toBe(false);
    expect(parseMoney("   ", "USD").ok).toBe(false);
    expect(parseMoney("₺450.000", "TRY").ok).toBe(false);
    expect(parseMoney("-100", "USD").ok).toBe(false);
    expect(parseMoney("1e6", "USD").ok).toBe(false);
    // A group that is not three digits long is not grouping, and guessing
    // which of the two readings was meant would be wrong half the time.
    expect(parseMoney("8.75", "TRY").ok).toBe(false);
    expect(parseMoney("1.2.3", "USD").ok).toBe(false);
  });

  it("refuses a value that would not survive the round trip", () => {
    expect(parseMoney("999999999999999999", "USD")).toEqual({
      ok: false,
      reason: "too_large",
    });
  });
});

describe("formatMoney", () => {
  it("formats without ever dividing in floating point", () => {
    expect(formatMoney(45000000, "TRY")).toBe("₺450.000,00");
    expect(formatMoney(45000000, "JPY")).toBe("¥45.000.000");
  });

  it("writes the decimal with a comma and the thousands with a dot", () => {
    // Section 8. The English form of these two is "$450,000.00" and "$19.99",
    // so this is what fails if the locale default is ever dropped.
    expect(formatMoney(45000000, "USD")).toBe("$450.000,00");
    expect(formatMoney(1999, "USD")).toBe("$19,99");
  });

  it("uses a non-breaking space, so equality checks need the real character", () => {
    //  , not a plain space. Intl separates a currency code from the number
    // with a non-breaking space so the two never split across a line. It is
    // the right character and travels into listing copy — do not strip it.
    expect(formatMoney(285750, "KWD")).toBe("KWD 285,750");
    expect(formatMoney(285750, "KWD")).not.toBe("KWD 285,750");
    expect(formatMoney(285750, "KWD")).toContain(" ");
  });

  it("keeps small amounts intact", () => {
    expect(formatMoney(5, "USD")).toBe("$0,05");
    expect(formatMoney(0, "USD")).toBe("$0,00");
  });
});

describe("round trip", () => {
  it("returns the same minor units through input value and back", () => {
    const cases: readonly [number, string][] = [
      [125000000, "USD"],
      [45000000, "JPY"],
      [285750, "KWD"],
      [1999, "USD"],
      [5, "USD"],
      [0, "JPY"],
    ];

    for (const [minorUnits, currency] of cases) {
      const parsed = parseMoney(toInputValue(minorUnits, currency), currency);
      expect(parsed, `${minorUnits} ${currency}`).toEqual({
        ok: true,
        minorUnits,
      });
    }
  });
});

describe("isSupportedCurrency", () => {
  it("accepts real codes and rejects shapes that merely look right", () => {
    expect(isSupportedCurrency("USD")).toBe(true);
    expect(isSupportedCurrency("KWD")).toBe(true);
    expect(isSupportedCurrency("usd")).toBe(false);
    expect(isSupportedCurrency("US")).toBe(false);
    expect(isSupportedCurrency("USDD")).toBe(false);
  });

  it("rejects a code that is well formed but not a currency", () => {
    // Intl accepts any three ASCII letters, so this is the case that tells
    // apart a real ISO 4217 check from a shape check.
    expect(isSupportedCurrency("ZZZ")).toBe(false);
    expect(isSupportedCurrency("XYZ")).toBe(false);
    expect(isSupportedCurrency("AAA")).toBe(false);
  });
});

describe("formatPrice", () => {
  it("drops decimals a whole price does not need", () => {
    // No market advertises a flat at 8.750.000,00.
    expect(formatPrice(875_000_000, "TRY")).toBe("₺8.750.000");
    expect(formatPrice(0, "USD")).toBe("$0");
  });

  it("keeps minor units when a price actually carries them", () => {
    expect(formatPrice(45_000_050, "GBP")).toBe("£450.000,50");
  });

  it("is unchanged for a currency with no minor units", () => {
    expect(formatPrice(45_000_000, "JPY")).toBe("¥45.000.000");
  });

  it("respects a three-decimal currency in both directions", () => {
    // Intl puts a non-breaking space after the code, so compare on digits.
    expect(formatPrice(285_000, "KWD").replace(/ /g, " ")).toBe("KWD 285");
    expect(formatPrice(285_750, "KWD").replace(/ /g, " ")).toBe("KWD 285,750");
  });

  it("never rounds a fractional amount away", () => {
    // 450.000,01 must not become 450.000.
    expect(formatPrice(45_000_001, "GBP")).toBe("£450.000,01");
  });
});

describe("formatListingPrice", () => {
  it("leaves a sale price as it is", () => {
    expect(formatListingPrice(875_000_000, "TRY", "sale")).toBe("₺8.750.000");
  });

  it("says a rent is monthly, because the column is shared (section 5)", () => {
    expect(formatListingPrice(4_500_000, "TRY", "rent")).toBe("₺45.000 / ay");
  });

  it("treats an unrecognised kind as a sale, which is the column default", () => {
    expect(formatListingPrice(4_500_000, "TRY", "")).toBe("₺45.000");
  });
});
