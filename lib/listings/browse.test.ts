import { describe, expect, it } from "vitest";

import {
  browseListings,
  filtersAreActive,
  parseBrowseFilters,
  type BrowsableListing,
  type BrowseFilters,
} from "./browse";

function listing(overrides: Partial<BrowsableListing> = {}): BrowsableListing {
  return {
    address_line: "Caferağa Mah. Moda Cad. 12",
    locality: "Kadıköy",
    admin_area: "İstanbul",
    property_type: "apartment",
    listing_kind: "sale",
    status: "active",
    price_minor_units: 1_000_000_00,
    portal_reference: null,
    ...overrides,
  };
}

const ALL: BrowseFilters = {
  query: "",
  status: "all",
  kind: "all",
  sort: "updated",
};

describe("parseBrowseFilters", () => {
  it("reads the four parameters", () => {
    expect(
      parseBrowseFilters({
        q: "  kadıköy  ",
        status: "draft",
        kind: "rent",
        sort: "price_asc",
      }),
    ).toEqual({
      query: "kadıköy",
      status: "draft",
      kind: "rent",
      sort: "price_asc",
    });
  });

  it("falls back to the defaults rather than failing on a stale url", () => {
    expect(
      parseBrowseFilters({ status: "archived", kind: "swap", sort: "beds" }),
    ).toEqual({ query: "", status: "all", kind: "all", sort: "updated" });
  });

  it("takes the first value when a parameter repeats", () => {
    expect(parseBrowseFilters({ q: ["moda", "fenerbahçe"] }).query).toBe("moda");
  });

  it("caps the query so a pasted paragraph cannot become the search", () => {
    expect(parseBrowseFilters({ q: "a".repeat(400) }).query).toHaveLength(120);
  });
});

describe("filtersAreActive", () => {
  it("is false for the default view", () => {
    expect(filtersAreActive(ALL)).toBe(false);
  });

  it("is true once anything is narrowed", () => {
    expect(filtersAreActive({ ...ALL, query: "moda" })).toBe(true);
    expect(filtersAreActive({ ...ALL, status: "sold" })).toBe(true);
    expect(filtersAreActive({ ...ALL, kind: "rent" })).toBe(true);
    expect(filtersAreActive({ ...ALL, sort: "locality" })).toBe(true);
  });
});

describe("browseListings", () => {
  it("keeps every row and the incoming order by default", () => {
    const rows = [listing({ locality: "Çankaya" }), listing()];
    expect(browseListings(rows, ALL)).toEqual(rows);
  });

  it("filters by status and by kind", () => {
    const rows = [
      listing({ status: "draft", listing_kind: "rent" }),
      listing({ status: "active", listing_kind: "rent" }),
      listing({ status: "active", listing_kind: "sale" }),
    ];

    expect(browseListings(rows, { ...ALL, status: "active" })).toHaveLength(2);
    expect(browseListings(rows, { ...ALL, kind: "rent" })).toHaveLength(2);
    expect(
      browseListings(rows, { ...ALL, status: "active", kind: "rent" }),
    ).toHaveLength(1);
  });

  it("finds a listing typed without its diacritics", () => {
    const rows = [listing()];
    expect(browseListings(rows, { ...ALL, query: "kadikoy" })).toHaveLength(1);
    expect(browseListings(rows, { ...ALL, query: "KADIKÖY" })).toHaveLength(1);
  });

  it("requires every word of the query, in any order", () => {
    const rows = [
      listing({ locality: "Kadıköy", listing_kind: "rent" }),
      listing({ locality: "Kadıköy", listing_kind: "sale" }),
      listing({ locality: "Çayyolu", listing_kind: "rent" }),
    ];

    expect(
      browseListings(rows, { ...ALL, query: "kiralık kadıköy" }),
    ).toHaveLength(1);
  });

  it("searches the label an agent reads on the card, not the stored slug", () => {
    const rows = [listing({ property_type: "summer_house" })];
    expect(browseListings(rows, { ...ALL, query: "yazlık" })).toHaveLength(1);
  });

  it("searches the portal reference, which is how a listing is looked up", () => {
    const rows = [listing({ portal_reference: "SHB-4471" }), listing()];
    expect(browseListings(rows, { ...ALL, query: "shb-4471" })).toHaveLength(1);
  });

  it("sorts by price in both directions", () => {
    const rows = [
      listing({ address_line: "orta", price_minor_units: 200 }),
      listing({ address_line: "ucuz", price_minor_units: 100 }),
      listing({ address_line: "pahalı", price_minor_units: 300 }),
    ];

    expect(
      browseListings(rows, { ...ALL, sort: "price_asc" }).map(
        (row) => row.address_line,
      ),
    ).toEqual(["ucuz", "orta", "pahalı"]);

    expect(
      browseListings(rows, { ...ALL, sort: "price_desc" }).map(
        (row) => row.address_line,
      ),
    ).toEqual(["pahalı", "orta", "ucuz"]);
  });

  it("puts a listing with no price last in both directions", () => {
    const rows = [
      listing({ address_line: "fiyatsız", price_minor_units: null }),
      listing({ address_line: "ucuz", price_minor_units: 100 }),
    ];

    for (const sort of ["price_asc", "price_desc"] as const) {
      expect(
        browseListings(rows, { ...ALL, sort }).map((row) => row.address_line),
      ).toEqual(["ucuz", "fiyatsız"]);
    }
  });

  it("sorts localities by Turkish collation", () => {
    const rows = [
      listing({ locality: "Çankaya" }),
      listing({ locality: "Zeytinburnu" }),
      listing({ locality: "Beşiktaş" }),
      listing({ locality: "İzmit" }),
    ];

    expect(
      browseListings(rows, { ...ALL, sort: "locality" }).map(
        (row) => row.locality,
      ),
    ).toEqual(["Beşiktaş", "Çankaya", "İzmit", "Zeytinburnu"]);
  });

  it("does not mutate the rows it was given", () => {
    const rows = [
      listing({ price_minor_units: 100 }),
      listing({ price_minor_units: 300 }),
    ];
    browseListings(rows, { ...ALL, sort: "price_desc" });
    expect(rows[0].price_minor_units).toBe(100);
  });
});
