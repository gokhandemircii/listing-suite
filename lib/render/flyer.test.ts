import { inflateSync } from "node:zlib";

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
    listingKind: "sale",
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

describe("Turkish in the printed flyer", () => {
  // The flyer used to be drawn with the fonts a PDF carries for free, whose
  // encoding is Latin-1: ç, ö and ü came out right, and İ, ı, ş, ğ and ₺ came
  // out as 0, 1, _ and º. A real flyer read "0stanbul" and "º500.000", which
  // is the product's most public document getting a buyer's city wrong.
  const turkish = context({
    address: {
      countryCode: "TR",
      adminArea: "İstanbul",
      locality: "Beylikdüzü",
      postalCode: "34520",
      line: "Yakuplu Mah. Hürriyet Cad. No: 12",
    },
    propertyType: "villa",
    specs: { beds: 2, baths: 3, rooms: 1, areaSqm: 180 },
    price: { minorUnits: 50_000_000, currencyCode: "TRY" },
    monthlyDues: { minorUnits: 200_000, currencyCode: "TRY" },
    features: [
      { slug: "steel_door", label: "Çelik kapı", category: "interior" },
      {
        slug: "furnishing",
        label: "Eşya durumu",
        category: "interior",
        value: { kind: "enum", option: "unfurnished" },
      },
    ],
    agent: { name: "Gökhan Demirci", phone: "+903120000000" },
    disclosureBlock: "Demirci Gayrimenkul\nYetki Belgesi No: 06-2026-1234",
  });

  const turkishContent = flyerContent(turkish, {
    description:
      "Beylikdüzü'nde, İstanbul'un Avrupa yakasında bir villa satışa sunuluyor. " +
      "İki yatak odası ve üç banyodan oluşuyor; çelik kapısı, bağımsız girişi " +
      "ve ışık alan bir salonu var.",
    shortDescription: "Beylikdüzü'nde iki yatak odalı villa.",
  });

  /**
   * Every code point the embedded subsets can draw.
   *
   * A PDF says this in each font's ToUnicode CMap, which maps the glyph ids
   * actually used back to Unicode. Reading it is the only honest check: that
   * a font file was embedded proves nothing about whether the text was drawn
   * with it, and the string "Helvetica" appears in every react-pdf document
   * as an unused default, so its absence cannot be asserted either.
   */
  function drawnCodePoints(pdf: Buffer): Set<number> {
    const bytes = pdf.toString("latin1");
    const points = new Set<number>();

    for (const match of bytes.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
      let text: string;
      try {
        text = inflateSync(Buffer.from(match[1], "latin1")).toString("latin1");
      } catch {
        continue; // Not a Flate stream: a font file, an image, a content stream.
      }
      if (!text.includes("beginbfchar") && !text.includes("beginbfrange")) continue;

      // pdfkit writes one bfrange whose destination is an array, one entry per
      // glyph id: `<0000> <0029> [<0000> <0130> <0073> …]`.
      for (const array of text.matchAll(/\[([^\]]*)\]/g)) {
        for (const value of array[1].matchAll(/<([0-9a-fA-F]{4,})>/g)) {
          points.add(parseInt(value[1].slice(0, 4), 16));
        }
      }

      // bfchar, should a future pdfkit write that shape instead.
      for (const block of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
        for (const pair of block[1].matchAll(
          /<[0-9a-fA-F]{4,}>\s*<([0-9a-fA-F]{4,})>/g,
        )) {
          points.add(parseInt(pair[1].slice(0, 4), 16));
        }
      }
    }

    return points;
  }

  const REQUIRED = {
    İ: 0x0130,
    ı: 0x0131,
    ş: 0x015f,
    ğ: 0x011f,
    ü: 0x00fc,
    ç: 0x00e7,
    "₺": 0x20ba,
    "²": 0x00b2,
  };

  for (const font of ["sans", "serif", "mono"] as const) {
    it(`draws İ ı ş ğ and ₺ from an embedded face — ${font}`, async () => {
      const brand: FlyerBrand = { ...DEFAULT_BRAND, font };
      const pdf = await renderFlyer("detail", turkishContent, brand, noImages);

      expect(isPdf(pdf)).toBe(true);
      expect(pdf.toString("latin1")).toContain("Noto");

      const drawn = drawnCodePoints(pdf);
      const missing = Object.entries(REQUIRED)
        .filter(([, code]) => !drawn.has(code))
        .map(([character]) => character);

      expect(missing).toEqual([]);
    });
  }
});
