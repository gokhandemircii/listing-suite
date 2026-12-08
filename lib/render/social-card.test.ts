import { describe, expect, it } from "vitest";

import type { ListingContext } from "@/lib/ai/context";

import {
  coverRect,
  readableInk,
  socialCardContent,
  socialFileName,
  socialSpecs,
} from "./social-card";

const DISCLOSURE = "Demir Emlak\nYetki belgesi 34/12345";

function context(overrides: Partial<ListingContext> = {}): ListingContext {
  return {
    address: {
      countryCode: "TR",
      adminArea: "İstanbul",
      locality: "Kadıköy",
      postalCode: "34710",
      line: "Caferağa Mah., Moda Cad. No: 148, Daire 7",
    },
    propertyType: "apartment",
    listingKind: "sale",
    specs: { beds: 3, baths: 2, rooms: 4, areaSqm: 135 },
    unitPreference: "metric",
    price: { minorUnits: 875_000_000, currencyCode: "TRY" },
    features: [],
    photos: [],
    agent: { name: "Gökhan Demirci", phone: "+905321234567" },
    disclosureBlock: DISCLOSURE,
    ...overrides,
  };
}

describe("socialSpecs", () => {
  it("reads beds and rooms as the room pattern Turkish listings use", () => {
    expect(socialSpecs(context())).toEqual(["3+1", "2 banyo", "135 m²"]);
  });

  it("falls back to a bed count when the total is not recorded", () => {
    expect(
      socialSpecs(context({ specs: { beds: 2, baths: 1 } })),
    ).toEqual(["2 yatak odası", "1 banyo"]);
  });

  it("prints nothing for a spec the listing does not record", () => {
    // An empty box reads as a mistake; an absent one reads as nothing.
    expect(socialSpecs(context({ specs: { areaSqm: 90 } }))).toEqual(["90 m²"]);
  });

  it("gives a plot its lot size", () => {
    expect(
      socialSpecs(context({ propertyType: "land", specs: { lotSqm: 1200 } })),
    ).toEqual(["1.200 m² arsa"]);
  });

  it("adds the plot to a house that has one, up to the cap of four", () => {
    const specs = socialSpecs(
      context({
        specs: { beds: 3, baths: 2, rooms: 4, areaSqm: 135, lotSqm: 400 },
      }),
    );
    expect(specs).toEqual(["3+1", "2 banyo", "135 m²", "400 m² arsa"]);
  });

  it("drops the plot rather than printing a fifth phrase", () => {
    // Four is what fits on one line of a 1080px card without shrinking.
    const specs = socialSpecs(
      context({
        specs: { beds: 3, baths: 2, areaSqm: 135, lotSqm: 400 },
      }),
    );
    expect(specs).toEqual(["3 yatak odası", "2 banyo", "135 m²", "400 m² arsa"]);
  });

  it("follows the agent's unit preference", () => {
    const specs = socialSpecs(
      context({ unitPreference: "imperial", specs: { areaSqm: 100 } }),
    );
    expect(specs[0]).toContain("ft²");
  });
});

describe("socialCardContent", () => {
  it("names the register and the property type", () => {
    expect(socialCardContent(context()).kind).toBe("Satılık daire");
  });

  it("calls a rental a rental and prices it by the month", () => {
    const content = socialCardContent(
      context({
        listingKind: "rent",
        price: { minorUnits: 4_500_000, currencyCode: "TRY" },
      }),
    );
    expect(content.kind).toBe("Kiralık daire");
    expect(content.price).toContain("/ ay");
  });

  it("leaves the street line off the card", () => {
    // Posted to strangers, and the property page carries the address.
    const content = socialCardContent(context());
    expect(content.place).toBe("Kadıköy, İstanbul");
    expect(JSON.stringify(content)).not.toContain("Moda Cad");
  });

  it("does not print a district and a province twice", () => {
    const content = socialCardContent(
      context({
        address: {
          countryCode: "TR",
          adminArea: "Beylikdüzü",
          locality: "Beylikdüzü",
          line: "Adnan Kahveci Mah. 1. Sok. No: 3",
        },
      }),
    );
    expect(content.place).toBe("Beylikdüzü");
  });

  it("carries the disclosure block exactly as the agent entered it (K7)", () => {
    expect(socialCardContent(context()).disclosure).toBe(DISCLOSURE);
  });

  it("says nothing about a price the listing does not have", () => {
    expect(socialCardContent(context({ price: undefined })).price).toBe("");
  });
});

describe("coverRect", () => {
  it("crops the sides of a landscape photograph for a square", () => {
    const rect = coverRect({ width: 2000, height: 1000 }, { width: 1080, height: 1080 });
    expect(rect).toEqual({ sx: 500, sy: 0, sw: 1000, sh: 1000 });
  });

  it("crops top and bottom of a landscape photograph for a wide band", () => {
    const rect = coverRect({ width: 1000, height: 1000 }, { width: 1080, height: 540 });
    expect(rect).toEqual({ sx: 0, sy: 250, sw: 1000, sh: 500 });
  });

  it("uses the whole frame when the ratios match", () => {
    const rect = coverRect({ width: 1600, height: 1600 }, { width: 1080, height: 1080 });
    expect(rect).toEqual({ sx: 0, sy: 0, sw: 1600, sh: 1600 });
  });

  it("returns an empty rectangle rather than dividing by zero", () => {
    expect(coverRect({ width: 0, height: 0 }, { width: 1080, height: 1080 })).toEqual({
      sx: 0,
      sy: 0,
      sw: 0,
      sh: 0,
    });
  });
});

describe("socialFileName", () => {
  it("names the file after the listing", () => {
    expect(socialFileName("moda-cad-kadikoy-y7tvhza", "story")).toBe(
      "moda-cad-kadikoy-y7tvhza-story.png",
    );
  });

  it("falls back when the slug has nothing a filesystem keeps", () => {
    expect(socialFileName("…", "square")).toBe("ilan-square.png");
  });
});

describe("readableInk", () => {
  it("puts white on a dark brand colour", () => {
    expect(readableInk("#0c0c0d")).toBe("#ffffff");
    expect(readableInk("#1f3a5f")).toBe("#ffffff");
  });

  it("puts black on a pale one, which a brand kit is allowed to hold", () => {
    expect(readableInk("#f2efe9")).toBe("#111111");
    expect(readableInk("#ffd166")).toBe("#111111");
  });

  it("reads the accent the product itself uses", () => {
    expect(readableInk("#e0813f")).toBe("#111111");
  });

  it("falls back to white rather than guessing at a broken colour", () => {
    expect(readableInk("")).toBe("#ffffff");
    expect(readableInk("rgb(1,2,3)")).toBe("#ffffff");
  });
});
