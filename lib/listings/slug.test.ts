import { describe, expect, it } from "vitest";

import { buildListingSlug, randomSlugSuffix, slugify } from "./slug";

/** The check constraint on listings.slug in migration 0005. */
const SLUG_CONSTRAINT = /^[a-z0-9]+(-[a-z0-9]+)*$/;

describe("slugify", () => {
  it("lowercases and joins words with hyphens", () => {
    expect(slugify("12 Maple Grove")).toBe("12-maple-grove");
  });

  it("drops punctuation rather than encoding it", () => {
    expect(slugify("Flat 4B, St. John's Court")).toBe("flat-4b-st-john-s-court");
  });

  it("collapses runs and trims the ends", () => {
    expect(slugify("  --  Apartment   7 -- ")).toBe("apartment-7");
  });

  it("strips accents down to their base letter", () => {
    expect(slugify("Malmö")).toBe("malmo");
    expect(slugify("Kraków")).toBe("krakow");
    expect(slugify("Ávila")).toBe("avila");
    expect(slugify("Zürich")).toBe("zurich");
  });

  it("handles Turkish letters, dotted and dotless", () => {
    // "İ".toLowerCase() is i + a combining dot, which the NFD pass removes.
    expect(slugify("İstanbul")).toBe("istanbul");
    expect(slugify("Şişli")).toBe("sisli");
    expect(slugify("Kağıthane")).toBe("kagithane");
  });

  it("handles letters that carry no combining mark", () => {
    expect(slugify("Ørestad")).toBe("orestad");
    expect(slugify("Æbeltoft")).toBe("aebeltoft");
    expect(slugify("Straße")).toBe("strasse");
    expect(slugify("Łódź")).toBe("lodz");
  });

  it("returns empty for a script with no Latin letters", () => {
    // Not a failure: buildListingSlug is the one that has to cope.
    expect(slugify("東京都渋谷区")).toBe("");
    expect(slugify("Οδός Ερμού")).toBe("");
  });
});

describe("buildListingSlug", () => {
  const suffix = "a1b2c3d";

  it("puts the address and town in front of the suffix", () => {
    expect(
      buildListingSlug(
        { addressLine: "12 Maple Grove", locality: "Bath", propertyType: "house" },
        suffix,
      ),
    ).toBe("12-maple-grove-bath-a1b2c3d");
  });

  it("falls back to the property type when the address transliterates to nothing", () => {
    expect(
      buildListingSlug(
        { addressLine: "東京都渋谷区", locality: "渋谷", propertyType: "apartment" },
        suffix,
      ),
    ).toBe(`apartment-${suffix}`);
  });

  it("keeps two flats at one address apart", () => {
    const parts = {
      addressLine: "12 Maple Grove",
      locality: "Bath",
      propertyType: "apartment",
    };
    expect(buildListingSlug(parts, "aaaaaaa")).not.toBe(
      buildListingSlug(parts, "bbbbbbb"),
    );
  });

  it("trims a long address on a word boundary", () => {
    const slug = buildListingSlug(
      {
        addressLine:
          "Apartment 14 in the Old Bakery Building on A Very Long Road Indeed Which Keeps Going",
        locality: "Newcastle upon Tyne",
        propertyType: "apartment",
      },
      suffix,
    );

    expect(slug.endsWith(`-${suffix}`)).toBe(true);
    expect(slug.length).toBeLessThanOrEqual(60 + 1 + suffix.length);
    // Trimmed between words, so no half word is left dangling.
    expect(slug).not.toContain("--");
  });

  it("always satisfies the database check constraint", () => {
    const awkward = [
      { addressLine: "東京都渋谷区", locality: "渋谷", propertyType: "condo" },
      { addressLine: "!!!", locality: "???", propertyType: "land" },
      { addressLine: "  ", locality: "  ", propertyType: "commercial" },
      { addressLine: "Straße 1", locality: "Köln", propertyType: "house" },
      { addressLine: "12 Maple Grove", locality: "Bath", propertyType: "house" },
    ];

    for (const parts of awkward) {
      const slug = buildListingSlug(parts, suffix);
      expect(SLUG_CONSTRAINT.test(slug), `${parts.addressLine} -> ${slug}`).toBe(
        true,
      );
    }
  });
});

describe("randomSlugSuffix", () => {
  it("produces a suffix the constraint accepts", () => {
    for (let i = 0; i < 50; i++) {
      expect(SLUG_CONSTRAINT.test(randomSlugSuffix())).toBe(true);
    }
  });

  it("does not repeat itself in a small sample", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) seen.add(randomSlugSuffix());
    expect(seen.size).toBe(200);
  });
});
