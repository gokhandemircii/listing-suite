import { describe, expect, it } from "vitest";

import type { ListingContext } from "@/lib/ai/context";

import { flyerContent } from "./flyer-data";
import { DEFAULT_BRAND, renderFlyer, type FlyerBrand } from "./flyer";

/**
 * Renders real PDFs. No API key and no network — @react-pdf/renderer runs
 * locally — so this belongs in the default suite: the flyer is a document an
 * agent prints and hands to someone, and "it compiled" is not evidence it
 * exists.
 */

const DISCLOSURE = "Doe & Co\nLicence 12345\nEqual Housing Opportunity";

function context(overrides: Partial<ListingContext> = {}): ListingContext {
  return {
    address: {
      countryCode: "GB",
      locality: "Bath",
      postalCode: "BA1 1AA",
      line: "12 Maple Grove",
    },
    propertyType: "house",
    specs: { beds: 4, baths: 2, areaSqm: 160, yearBuilt: 1897 },
    unitPreference: "metric",
    price: { minorUnits: 65_000_000, currencyCode: "GBP" },
    features: [
      { slug: "bay_window", label: "Bay window", category: "interior" },
      {
        slug: "attached_garage",
        label: "Attached garage",
        category: "exterior",
        value: { kind: "number", amount: 2, unit: "car" },
      },
    ],
    photos: [],
    agent: { name: "Alex Doe", phone: "+441225000000" },
    disclosureBlock: DISCLOSURE,
    ...overrides,
  };
}

const content = flyerContent(context(), {
  description:
    "A handsome Victorian house on Maple Grove. Four bedrooms, a bay window " +
    "to the front and a garden behind.",
  shortDescription: "Four-bedroom Victorian with a bay window.",
});

const noImages = { photo: null, logo: null, headshot: null };

function isPdf(buffer: Buffer): boolean {
  return buffer.subarray(0, 5).toString("latin1") === "%PDF-";
}

describe("renderFlyer", () => {
  it("produces a PDF from the photo template", async () => {
    const pdf = await renderFlyer("photo", content, DEFAULT_BRAND, noImages);
    expect(isPdf(pdf)).toBe(true);
    expect(pdf.length).toBeGreaterThan(1000);
  }, 30_000);

  it("produces a PDF from the detail template", async () => {
    const pdf = await renderFlyer("detail", content, DEFAULT_BRAND, noImages);
    expect(isPdf(pdf)).toBe(true);
    expect(pdf.length).toBeGreaterThan(1000);
  }, 30_000);

  it("renders with no photograph, no logo and no headshot", async () => {
    // A listing with no photos yet still has to produce a flyer rather than
    // throwing on a null image.
    const bare = flyerContent(context({ features: [], specs: {} }), {
      description: null,
      shortDescription: null,
    });
    const pdf = await renderFlyer("photo", bare, DEFAULT_BRAND, noImages);
    expect(isPdf(pdf)).toBe(true);
  }, 30_000);

  it("renders in every typeface the brand kit offers", async () => {
    // font_choice stores a family precisely because these three are the faces
    // a PDF can be built from without embedding a file.
    for (const font of ["sans", "serif", "mono"] as const) {
      const brand: FlyerBrand = { ...DEFAULT_BRAND, font };
      const pdf = await renderFlyer("detail", content, brand, noImages);
      expect(isPdf(pdf), font).toBe(true);
    }
  }, 60_000);

  it("takes the brand colours without complaint", async () => {
    const brand: FlyerBrand = {
      primary: "#1f4ed8",
      secondary: "#0f172a",
      font: "sans",
    };
    const pdf = await renderFlyer("photo", content, brand, noImages);
    expect(isPdf(pdf)).toBe(true);
  }, 30_000);

  it("renders a listing with a great many features", async () => {
    const many = flyerContent(
      context({
        features: Array.from({ length: 40 }, (_, index) => ({
          slug: `feature_${index}`,
          label: `Feature number ${index}`,
          category: "interior",
        })),
      }),
      { description: null, shortDescription: null },
    );

    const pdf = await renderFlyer("detail", many, DEFAULT_BRAND, noImages);
    expect(isPdf(pdf)).toBe(true);
  }, 30_000);

  it("carries the disclosure block into the document (K7)", async () => {
    // The text lands in a compressed stream, so this asserts the content the
    // renderer was given rather than searching the bytes.
    expect(content.disclosureBlock).toBe(DISCLOSURE);

    const bare = await renderFlyer(
      "photo",
      { ...content, disclosureBlock: "" },
      DEFAULT_BRAND,
      noImages,
    );
    const complete = await renderFlyer("photo", content, DEFAULT_BRAND, noImages);

    // A document carrying three extra lines of text is a larger document.
    expect(complete.length).toBeGreaterThan(bare.length);
  }, 60_000);
});
