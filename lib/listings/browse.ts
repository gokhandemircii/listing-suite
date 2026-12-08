/**
 * Searching, filtering and ordering the listing list.
 *
 * The list page orders by `updated_at` and shows everything. That is the right
 * default and a poor thirtieth listing: an agent looking for the Kadıköy flat
 * scrolls, and an agent who wants only the rentals cannot ask for them.
 *
 * All of it happens here rather than in the query, for one reason: the page
 * already loads every row to count outputs and photographs against them
 * (`loadDashboard`), so a WHERE clause would not save a round trip, and a
 * filter in SQL could not fold Turkish diacritics the way `foldTr` does
 * without a database collation decision we have no reason to take. If the row
 * count ever grows past what one page should load, the filters move into the
 * query and this module keeps its shape.
 *
 * Pure: no database, no request. The page passes rows in and renders what
 * comes back.
 */

import { foldTr } from "@/lib/text/turkish";

import {
  LISTING_KIND_LABELS,
  LISTING_KINDS,
  LISTING_STATUSES,
  PROPERTY_TYPE_LABELS,
  type ListingKind,
  type ListingStatus,
} from "./form";

export const LISTING_SORTS = [
  "updated",
  "price_desc",
  "price_asc",
  "locality",
] as const;

export type ListingSort = (typeof LISTING_SORTS)[number];

export const LISTING_SORT_LABELS: Readonly<Record<ListingSort, string>> = {
  updated: "Son değişen önce",
  price_desc: "Fiyat: yüksekten düşüğe",
  price_asc: "Fiyat: düşükten yükseğe",
  locality: "Semte göre",
};

/** The fields the list page already reads. Nothing here is loaded for search. */
export type BrowsableListing = {
  address_line: string;
  locality: string;
  admin_area: string | null;
  property_type: string;
  listing_kind: string;
  status: string;
  price_minor_units: number | null;
  portal_reference: string | null;
};

export type BrowseFilters = {
  query: string;
  status: ListingStatus | "all";
  kind: ListingKind | "all";
  sort: ListingSort;
};

export const DEFAULT_BROWSE_FILTERS: BrowseFilters = {
  query: "",
  status: "all",
  kind: "all",
  sort: "updated",
};

function first(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

/**
 * Read the filters out of the query string. Anything unrecognised falls back
 * to the default rather than erroring: a hand-edited or stale URL should show
 * the list, not a failure.
 */
export function parseBrowseFilters(
  params: Readonly<Record<string, string | string[] | undefined>>,
): BrowseFilters {
  const status = first(params.status);
  const kind = first(params.kind);
  const sort = first(params.sort);

  return {
    query: first(params.q).trim().slice(0, 120),
    status: (LISTING_STATUSES as readonly string[]).includes(status)
      ? (status as ListingStatus)
      : "all",
    kind: (LISTING_KINDS as readonly string[]).includes(kind)
      ? (kind as ListingKind)
      : "all",
    sort: (LISTING_SORTS as readonly string[]).includes(sort)
      ? (sort as ListingSort)
      : "updated",
  };
}

/** Whether the agent has narrowed anything — decides if "Temizle" is offered. */
export function filtersAreActive(filters: BrowseFilters): boolean {
  return (
    filters.query !== "" ||
    filters.status !== "all" ||
    filters.kind !== "all" ||
    filters.sort !== "updated"
  );
}

/**
 * Everything one listing can be found by. The type and kind labels are in
 * here on purpose: the agent reads "Kiralık daire" on the card, so typing it
 * should find the card. Searching the slug would match nothing a person can
 * see, and searching the price would collide with the room count.
 */
function haystack(listing: BrowsableListing): string {
  const type =
    (PROPERTY_TYPE_LABELS as Readonly<Record<string, string>>)[
      listing.property_type
    ] ?? listing.property_type;
  const kind =
    (LISTING_KIND_LABELS as Readonly<Record<string, string>>)[
      listing.listing_kind
    ] ?? listing.listing_kind;

  return foldTr(
    [
      listing.address_line,
      listing.locality,
      listing.admin_area ?? "",
      listing.portal_reference ?? "",
      type,
      kind,
    ].join(" "),
  );
}

/**
 * Every word of the query has to appear somewhere. "kadıköy kiralık" finds
 * the rentals in Kadıköy and not every rental; order does not matter, because
 * an agent types the words they remember in the order they remember them.
 */
function matchesQuery(listing: BrowsableListing, query: string): boolean {
  const words = foldTr(query).split(" ").filter(Boolean);
  if (words.length === 0) return true;

  const text = haystack(listing);
  return words.every((word) => text.includes(word));
}

/**
 * Listings with no price sort last in both directions. They are drafts whose
 * figure has not been typed yet, and burying them under the cheapest flat in
 * ascending order would hide exactly the listings that still need work.
 */
function byPrice(
  a: BrowsableListing,
  b: BrowsableListing,
  descending: boolean,
): number {
  const left = a.price_minor_units;
  const right = b.price_minor_units;
  if (left === null && right === null) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return descending ? right - left : left - right;
}

export function browseListings<T extends BrowsableListing>(
  rows: readonly T[],
  filters: BrowseFilters,
): T[] {
  const kept = rows.filter(
    (row) =>
      (filters.status === "all" || row.status === filters.status) &&
      (filters.kind === "all" || row.listing_kind === filters.kind) &&
      matchesQuery(row, filters.query),
  );

  switch (filters.sort) {
    case "price_desc":
      return kept.slice().sort((a, b) => byPrice(a, b, true));
    case "price_asc":
      return kept.slice().sort((a, b) => byPrice(a, b, false));
    case "locality":
      // Section 8: always with "tr", or ç/ğ/ı/ö/ş/ü land in the wrong place.
      return kept
        .slice()
        .sort((a, b) =>
          a.locality.localeCompare(b.locality, "tr") ||
          a.address_line.localeCompare(b.address_line, "tr"),
        );
    default:
      // The query already ordered by `updated_at` descending.
      return kept;
  }
}
