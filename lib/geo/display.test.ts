import { describe, expect, it } from "vitest";

import { COUNTRIES } from "./countries";
import { CURRENCIES } from "@/lib/money/currencies";
import {
  countryName,
  countryOptions,
  currencyName,
  currencyOptions,
  sortByName,
} from "./display";

describe("country and currency names in Turkish", () => {
  it("names the markets an agent here actually works in", () => {
    expect(countryName("TR", "Turkey")).toBe("Türkiye");
    expect(countryName("DE", "Germany")).toBe("Almanya");
    expect(countryName("GB", "United Kingdom")).toBe("Birleşik Krallık");
    expect(countryName("GR", "Greece")).toBe("Yunanistan");
  });

  it("names currencies in Turkish", () => {
    expect(currencyName("TRY", "Turkish Lira")).toBe("Türk lirası");
    expect(currencyName("USD", "US Dollar")).toBe("ABD doları");
  });

  it("names XK too, which the English list could not", () => {
    // Kosovo has no officially assigned ISO code, so this was expected to
    // fall through to the English name. Turkish ICU resolves it anyway.
    expect(countryName("XK", "Kosovo")).toBe("Kosova");
  });

  it("falls back rather than throwing on a code that is not one", () => {
    expect(countryName("ZZZZ", "Bilinmiyor")).toBe("Bilinmiyor");
    expect(currencyName("", "Bilinmiyor")).toBe("Bilinmiyor");
  });
});

describe("Turkish ordering", () => {
  it("puts ç, ğ, ı, ö, ş and ü where a Turkish reader looks for them", () => {
    // The bug this prevents: a default sort compares code points, so "Çad"
    // lands after "Zimbabve" and "Ürdün" after everything.
    const sorted = sortByName([
      { code: "1", name: "Zimbabve" },
      { code: "2", name: "Çad" },
      { code: "3", name: "Ürdün" },
      { code: "4", name: "Almanya" },
      { code: "5", name: "İtalya" },
    ]).map((option) => option.name);

    expect(sorted).toEqual(["Almanya", "Çad", "İtalya", "Ürdün", "Zimbabve"]);
  });

  it("orders the real country list by its Turkish names", () => {
    const names = countryOptions(COUNTRIES).map((option) => option.name);
    expect(names).toEqual([...names].sort(new Intl.Collator("tr").compare));
    expect(names).toContain("Türkiye");
  });

  it("keeps every code through naming and sorting", () => {
    // Renaming must not quietly drop or duplicate an option: the code is the
    // value the form submits.
    for (const [options, source] of [
      [countryOptions(COUNTRIES), COUNTRIES],
      [currencyOptions(CURRENCIES), CURRENCIES],
    ] as const) {
      expect(options).toHaveLength(source.length);
      expect(new Set(options.map((o) => o.code)).size).toBe(source.length);
    }
  });

  it("leaves no option without a name", () => {
    for (const option of [
      ...countryOptions(COUNTRIES),
      ...currencyOptions(CURRENCIES),
    ]) {
      expect(option.name.trim().length, option.code).toBeGreaterThan(0);
      expect(option.name, option.code).not.toBe(option.code);
    }
  });
});
