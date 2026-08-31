import { describe, expect, it } from "vitest";

import {
  BRAND_FONTS,
  DEFAULT_BRAND_FONT,
  isBrandFont,
  normalizeHexColor,
} from "./colors";

describe("normalizeHexColor", () => {
  it("keeps a colour picker value as it is", () => {
    expect(normalizeHexColor("#1f4ed8")).toBe("#1f4ed8");
  });

  it("lowercases, so the same colour is one value in the database", () => {
    expect(normalizeHexColor("#1F4ED8")).toBe("#1f4ed8");
  });

  it("accepts a missing hash and surrounding space", () => {
    expect(normalizeHexColor("  1f4ed8 ")).toBe("#1f4ed8");
  });

  it("expands CSS shorthand", () => {
    expect(normalizeHexColor("#abc")).toBe("#aabbcc");
    expect(normalizeHexColor("FFF")).toBe("#ffffff");
  });

  it("rejects anything that is not a hex colour", () => {
    // Named colours and rgb() are valid CSS but the check constraint in
    // migration 0003 does not take them, and the PDF flyer cannot parse them.
    for (const input of [
      "red",
      "rgb(31, 78, 216)",
      "#12345",
      "#1234567",
      "#ggg",
      "",
      "   ",
      "#",
    ]) {
      expect(normalizeHexColor(input), input).toBeNull();
    }
  });

  it("returns a value the database check constraint accepts", () => {
    const constraint = /^#[0-9a-f]{6}$/;
    for (const input of ["#ABC", "1f4ed8", " #FfFfFf "]) {
      const normalized = normalizeHexColor(input);
      expect(normalized).not.toBeNull();
      expect(constraint.test(normalized as string), input).toBe(true);
    }
  });
});

describe("isBrandFont", () => {
  it("accepts every listed family", () => {
    for (const font of BRAND_FONTS) expect(isBrandFont(font)).toBe(true);
  });

  it("rejects a font name, which is not what this field holds", () => {
    expect(isBrandFont("Helvetica")).toBe(false);
    expect(isBrandFont("")).toBe(false);
    expect(isBrandFont(undefined)).toBe(false);
    expect(isBrandFont(2)).toBe(false);
  });

  it("has a default that is itself a valid choice", () => {
    expect(isBrandFont(DEFAULT_BRAND_FONT)).toBe(true);
  });
});
