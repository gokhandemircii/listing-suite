import { describe, expect, it } from "vitest";

import {
  numberDrift,
  numbersIn,
  parseEnglishNumberWords,
  parseGroupedNumber,
} from "./numbers";

describe("parseGroupedNumber", () => {
  it("reads a Turkish price and an English one as the same number", () => {
    expect(parseGroupedNumber("5.000.000")).toBe(5_000_000);
    expect(parseGroupedNumber("5,000,000")).toBe(5_000_000);
  });

  it("reads a decimal written either way", () => {
    expect(parseGroupedNumber("120,5")).toBe(120.5);
    expect(parseGroupedNumber("120.5")).toBe(120.5);
  });

  it("treats a lone three-digit group as thousands", () => {
    // 1.234 is a thousand two hundred in both conventions far more often
    // than it is one point two three four, in a listing.
    expect(parseGroupedNumber("1.234")).toBe(1234);
    expect(parseGroupedNumber("1,234")).toBe(1234);
  });

  it("refuses what is not a number", () => {
    expect(parseGroupedNumber("3+1")).toBeNull();
    expect(parseGroupedNumber("m²")).toBeNull();
    expect(parseGroupedNumber("")).toBeNull();
  });
});

describe("parseEnglishNumberWords", () => {
  it("reads the spellings a model actually writes", () => {
    expect(parseEnglishNumberWords("three")).toBe(3);
    expect(parseEnglishNumberWords("twenty")).toBe(20);
    expect(parseEnglishNumberWords("four hundred and fifty thousand")).toBe(450_000);
    expect(parseEnglishNumberWords("five million")).toBe(5_000_000);
  });

  it("refuses a word that is not a number", () => {
    expect(parseEnglishNumberWords("spacious")).toBeNull();
    expect(parseEnglishNumberWords("")).toBeNull();
  });
});

describe("numbersIn", () => {
  it("counts a number twice when the text says it twice", () => {
    // "2 bedrooms, 2 bathrooms" is two facts, and a translation that keeps
    // only one of them has dropped one.
    expect(numbersIn("2 yatak odası, 2 banyo", "tr")).toEqual([2, 2]);
  });

  it("reads digits and spelled numbers as the same thing", () => {
    expect(numbersIn("three bedrooms", "en")).toEqual([3]);
    expect(numbersIn("3 bedrooms", "en")).toEqual([3]);
  });

  it("reads a Turkish spelled number", () => {
    expect(numbersIn("üç banyo", "tr")).toEqual([3]);
  });
});

describe("numberDrift", () => {
  const options = { sourceLanguage: "tr", translationLanguage: "en" } as const;

  it("passes a faithful translation, whichever way the figures are written", () => {
    const drift = numberDrift(
      "120 m², 3 yatak odası, 5.000.000 ₺",
      "120 m², three bedrooms, ₺5,000,000",
      options,
    );
    expect(drift).toEqual({ added: [], dropped: [] });
  });

  it("catches a figure the translation invented", () => {
    // The dangerous one: the English says something nobody wrote, and it
    // reads perfectly well, so no human proofreading it would notice.
    const drift = numberDrift(
      "Geniş bir salonu var.",
      "It has a large living room of 45 m².",
      options,
    );
    expect(drift.added).toEqual([45]);
  });

  it("catches a figure the translation changed", () => {
    const drift = numberDrift("120 m²", "140 m²", options);
    expect(drift.added).toEqual([140]);
    expect(drift.dropped).toEqual([120]);
  });

  it("reports a figure the translation left out", () => {
    const drift = numberDrift("3 yatak odası, 2 banyo", "three bedrooms", options);
    expect(drift.dropped).toEqual([2]);
    expect(drift.added).toEqual([]);
  });

  it("does not mind the order they are written in", () => {
    const drift = numberDrift("2 banyo, 3 oda", "3 rooms, 2 bathrooms", options);
    expect(drift).toEqual({ added: [], dropped: [] });
  });
});
