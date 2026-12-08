import { describe, expect, it } from "vitest";

import {
  listingStatusLabel,
  parseListingForm,
  type ListingFormInput,
} from "./form";

function input(overrides: Partial<ListingFormInput> = {}): ListingFormInput {
  return {
    countryCode: "GB",
    adminArea: "",
    locality: "Bath",
    postalCode: "",
    addressLine: "12 Maple Grove",
    propertyType: "house",
    listingKind: "sale",
    beds: "",
    baths: "",
    rooms: "",
    area: "",
    lot: "",
    lotUnit: "sqm",
    yearBuilt: "",
    price: "",
    monthlyDues: "",
    deposit: "",
    currencyCode: "GBP",
    portalReference: "",
    status: "",
    ...overrides,
  };
}

const METRIC = { unitPreference: "metric" } as const;
const IMPERIAL = { unitPreference: "imperial" } as const;

function values(result: ReturnType<typeof parseListingForm>) {
  if (!result.ok) throw new Error(`expected ok, got ${JSON.stringify(result.errors)}`);
  return result.values;
}

function errors(result: ReturnType<typeof parseListingForm>) {
  if (result.ok) throw new Error("expected errors, got a parsed listing");
  return result.errors;
}

describe("required fields", () => {
  it("accepts the minimum a listing needs", () => {
    const parsed = values(parseListingForm(input(), METRIC));
    expect(parsed.address_line).toBe("12 Maple Grove");
    expect(parsed.locality).toBe("Bath");
    expect(parsed.country_code).toBe("GB");
    expect(parsed.property_type).toBe("house");
    expect(parsed.status).toBe("draft");
  });

  it("leaves every optional field null rather than empty string", () => {
    const parsed = values(parseListingForm(input(), METRIC));
    expect(parsed.admin_area).toBeNull();
    expect(parsed.postal_code).toBeNull();
    expect(parsed.portal_reference).toBeNull();
    expect(parsed.beds).toBeNull();
    expect(parsed.area_sqm).toBeNull();
    expect(parsed.price_minor_units).toBeNull();
  });

  it("names the field that is missing", () => {
    const found = errors(
      parseListingForm(input({ addressLine: "  ", locality: "" }), METRIC),
    );
    expect(found.addressLine).toBeDefined();
    expect(found.locality).toBeDefined();
  });

  it("rejects a country or currency that is not a real code", () => {
    const found = errors(
      parseListingForm(input({ countryCode: "XX", currencyCode: "ZZZ" }), METRIC),
    );
    expect(found.countryCode).toBeDefined();
    expect(found.currencyCode).toBeDefined();
  });

  it("uppercases codes so one country is one value", () => {
    const parsed = values(
      parseListingForm(input({ countryCode: "gb", currencyCode: "gbp" }), METRIC),
    );
    expect(parsed.country_code).toBe("GB");
    expect(parsed.currency_code).toBe("GBP");
  });
});

describe("area is stored in square metres", () => {
  it("takes metric input as metres", () => {
    const parsed = values(parseListingForm(input({ area: "120" }), METRIC));
    expect(parsed.area_sqm).toBe(120);
  });

  it("converts imperial input", () => {
    // 1,000 sq ft is 92.90304 m². The agent types feet, the column holds metres.
    const parsed = values(parseListingForm(input({ area: "1000" }), IMPERIAL));
    expect(parsed.area_sqm).toBeCloseTo(92.90304, 5);
  });

  it("reads grouped digits the way they are typed", () => {
    const parsed = values(parseListingForm(input({ area: "1.250" }), IMPERIAL));
    expect(parsed.area_sqm).toBeCloseTo(116.128_8, 4);
  });

  it("lets a lot carry its own unit", () => {
    const acres = values(
      parseListingForm(input({ lot: "0,25", lotUnit: "acre" }), IMPERIAL),
    );
    expect(acres.lot_sqm).toBeCloseTo(1011.714, 3);

    const hectares = values(
      parseListingForm(input({ lot: "2", lotUnit: "hectare" }), METRIC),
    );
    expect(hectares.lot_sqm).toBe(20000);
  });

  it("rejects a lot with no unit chosen", () => {
    expect(
      errors(parseListingForm(input({ lot: "0.25", lotUnit: "" }), METRIC)).lot,
    ).toBeDefined();
  });

  it("rejects an area that is not a number", () => {
    expect(errors(parseListingForm(input({ area: "big" }), METRIC)).area)
      .toBeDefined();
  });
});

describe("price is stored in minor units", () => {
  it("handles a two-decimal currency", () => {
    const parsed = values(
      parseListingForm(input({ price: "450000", currencyCode: "GBP" }), METRIC),
    );
    expect(parsed.price_minor_units).toBe(45_000_000);
  });

  it("keeps the kurus someone typed", () => {
    const parsed = values(
      parseListingForm(input({ price: "19,99", currencyCode: "TRY" }), METRIC),
    );
    expect(parsed.price_minor_units).toBe(1999);
  });

  it("reads a price written with Turkish grouping", () => {
    const parsed = values(
      parseListingForm(input({ price: "8.750.000", currencyCode: "TRY" }), METRIC),
    );
    expect(parsed.price_minor_units).toBe(875_000_000);
  });

  it("treats a zero-decimal currency as whole units", () => {
    const parsed = values(
      parseListingForm(input({ price: "45000000", currencyCode: "JPY" }), METRIC),
    );
    expect(parsed.price_minor_units).toBe(45_000_000);
  });

  it("refuses decimals a currency does not have", () => {
    const found = errors(
      parseListingForm(input({ price: "1000,5", currencyCode: "JPY" }), METRIC),
    );
    // Rejected, not rounded: 1000,5 yen is a mistake, not 1000 yen.
    expect(found.price).toContain("kuruş hanesi yoktur");
  });

  it("handles a three-decimal currency", () => {
    const parsed = values(
      parseListingForm(input({ price: "285,750", currencyCode: "KWD" }), METRIC),
    );
    expect(parsed.price_minor_units).toBe(285_750);
  });

  it("does not report a price error when the currency itself is wrong", () => {
    const found = errors(
      parseListingForm(input({ price: "100", currencyCode: "ZZZ" }), METRIC),
    );
    expect(found.currencyCode).toBeDefined();
    expect(found.price).toBeUndefined();
  });
});

describe("counts and year", () => {
  it("keeps a half bath", () => {
    const parsed = values(parseListingForm(input({ baths: "2.5" }), METRIC));
    expect(parsed.baths).toBe(2.5);
  });

  it("takes rooms alongside beds, for markets that quote rooms", () => {
    const parsed = values(
      parseListingForm(input({ beds: "3", rooms: "5" }), METRIC),
    );
    expect(parsed.beds).toBe(3);
    expect(parsed.rooms).toBe(5);
  });

  it("rejects a count that is not a number or is out of range", () => {
    expect(errors(parseListingForm(input({ beds: "lots" }), METRIC)).beds).toBeDefined();
    expect(errors(parseListingForm(input({ beds: "500" }), METRIC)).beds).toBeDefined();
  });

  it("accepts a plausible year and rejects the rest", () => {
    expect(values(parseListingForm(input({ yearBuilt: "1897" }), METRIC)).year_built)
      .toBe(1897);
    expect(errors(parseListingForm(input({ yearBuilt: "97" }), METRIC)).yearBuilt)
      .toBeDefined();
    expect(errors(parseListingForm(input({ yearBuilt: "2200" }), METRIC)).yearBuilt)
      .toBeDefined();
  });
});

describe("status", () => {
  it("defaults to draft when the form does not send one", () => {
    expect(values(parseListingForm(input({ status: "" }), METRIC)).status).toBe("draft");
  });

  it("accepts the four real statuses and nothing else", () => {
    for (const status of ["draft", "active", "pending", "sold"]) {
      expect(values(parseListingForm(input({ status }), METRIC)).status).toBe(status);
    }
    expect(errors(parseListingForm(input({ status: "archived" }), METRIC)).status)
      .toBeDefined();
  });
});

describe("aidat", () => {
  const TRY_INPUT = { currencyCode: "TRY" as const };

  it("is stored in minor units of the listing's own currency", () => {
    const parsed = values(
      parseListingForm(input({ ...TRY_INPUT, monthlyDues: "1.750" }), METRIC),
    );
    expect(parsed.monthly_dues_minor_units).toBe(175000);
    expect(parsed.currency_code).toBe("TRY");
  });

  it("left blank stays null, and null is not zero", () => {
    // The distinction is load-bearing for K2: a listing that recorded no
    // service charge must produce copy that says nothing about one, where 0
    // would invite "aidat yok" — a claim nobody made.
    const parsed = values(parseListingForm(input({ monthlyDues: "" }), METRIC));
    expect(parsed.monthly_dues_minor_units).toBeNull();

    const zero = values(parseListingForm(input({ monthlyDues: "0" }), METRIC));
    expect(zero.monthly_dues_minor_units).toBe(0);
  });

  it("follows the currency's own decimal rule, like the price does", () => {
    expect(
      errors(
        parseListingForm(
          input({ currencyCode: "JPY", monthlyDues: "1750.25" }),
          METRIC,
        ),
      ).monthlyDues,
    ).toBeDefined();
  });

  it("rejects text where a number belongs", () => {
    expect(
      errors(parseListingForm(input({ monthlyDues: "bilinmiyor" }), METRIC))
        .monthlyDues,
    ).toBeDefined();
  });
});

describe("property types", () => {
  it("accepts the Turkish categories added in 0022", () => {
    for (const propertyType of ["villa", "summer_house", "duplex"]) {
      expect(
        values(parseListingForm(input({ propertyType }), METRIC)).property_type,
      ).toBe(propertyType);
    }
  });

  it("still accepts the six that came before, so old listings stay valid", () => {
    for (const propertyType of [
      "house",
      "apartment",
      "condo",
      "townhouse",
      "land",
      "commercial",
    ]) {
      expect(
        values(parseListingForm(input({ propertyType }), METRIC)).property_type,
      ).toBe(propertyType);
    }
  });

  it("rejects anything else", () => {
    expect(
      errors(parseListingForm(input({ propertyType: "castle" }), METRIC))
        .propertyType,
    ).toBeDefined();
  });
});

describe("satılık and kiralık", () => {
  it("defaults to a sale when nothing is chosen", () => {
    expect(
      values(parseListingForm(input({ listingKind: "" }), METRIC)).listing_kind,
    ).toBe("sale");
  });

  it("records a rental", () => {
    expect(
      values(parseListingForm(input({ listingKind: "rent" }), METRIC))
        .listing_kind,
    ).toBe("rent");
  });

  it("rejects a kind it does not know", () => {
    expect(
      errors(parseListingForm(input({ listingKind: "auction" }), METRIC))
        .listingKind,
    ).toBeDefined();
  });

  it("stores a deposit on a rental, in the listing's own currency", () => {
    expect(
      values(
        parseListingForm(
          input({ listingKind: "rent", deposit: "60.000", currencyCode: "TRY" }),
          METRIC,
        ),
      ).deposit_minor_units,
    ).toBe(6_000_000);
  });

  it("drops a deposit typed against a sale rather than storing one", () => {
    expect(
      values(
        parseListingForm(
          input({ listingKind: "sale", deposit: "60.000", currencyCode: "TRY" }),
          METRIC,
        ),
      ).deposit_minor_units,
    ).toBeNull();
  });

  it("leaves an unrecorded deposit null, which is not zero (K2)", () => {
    expect(
      values(parseListingForm(input({ listingKind: "rent" }), METRIC))
        .deposit_minor_units,
    ).toBeNull();
  });

  it("reports a deposit that is not a number", () => {
    expect(
      errors(
        parseListingForm(
          input({ listingKind: "rent", deposit: "altmış bin" }),
          METRIC,
        ),
      ).deposit,
    ).toBeDefined();
  });
});

describe("listingStatusLabel", () => {
  it("says satıldı for a sale and kiralandı for a rental", () => {
    expect(listingStatusLabel("sold", "sale")).toBe("Satıldı");
    expect(listingStatusLabel("sold", "rent")).toBe("Kiralandı");
  });

  it("leaves the other three alone, because they read the same either way", () => {
    for (const status of ["draft", "active", "pending"] as const) {
      expect(listingStatusLabel(status, "rent")).toBe(
        listingStatusLabel(status, "sale"),
      );
    }
  });
});
