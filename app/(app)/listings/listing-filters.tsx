"use client";

import Link from "next/link";
import { useRef } from "react";

import {
  LISTING_SORT_LABELS,
  LISTING_SORTS,
  type BrowseFilters,
} from "@/lib/listings/browse";
import {
  LISTING_KIND_LABELS,
  LISTING_KINDS,
  LISTING_STATUS_LABELS,
  LISTING_STATUSES,
} from "@/lib/listings/form";

/**
 * A plain GET form, so the narrowed list has a URL the agent can bookmark and
 * the back button returns to. The only thing JavaScript does here is submit
 * on change — a "Uygula" button beside four controls would be one click
 * between every thought and its answer.
 */
export function ListingFilters({
  filters,
  active,
  shown,
  total,
}: {
  filters: BrowseFilters;
  active: boolean;
  shown: number;
  total: number;
}) {
  const form = useRef<HTMLFormElement>(null);

  const submit = () => form.current?.requestSubmit();

  return (
    <form ref={form} action="/listings" method="get" className="mt-8">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          name="q"
          defaultValue={filters.query}
          placeholder="Adres, semt, portal no"
          aria-label="İlanlarda ara"
          className="ui-field h-10 w-full py-0 sm:w-56"
        />

        <select
          name="kind"
          defaultValue={filters.kind}
          aria-label="İlan türü"
          onChange={submit}
          className="ui-field h-10 w-auto py-0"
        >
          <option value="all">Satılık ve kiralık</option>
          {LISTING_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {LISTING_KIND_LABELS[kind]}
            </option>
          ))}
        </select>

        <select
          name="status"
          defaultValue={filters.status}
          aria-label="Durum"
          onChange={submit}
          className="ui-field h-10 w-auto py-0"
        >
          <option value="all">Her durum</option>
          {LISTING_STATUSES.map((status) => (
            <option key={status} value={status}>
              {/* The list mixes sales and rentals, so the fourth state cannot
                  be named for only one of them. */}
              {status === "sold"
                ? "Satıldı / kiralandı"
                : LISTING_STATUS_LABELS[status]}
            </option>
          ))}
        </select>

        <select
          name="sort"
          defaultValue={filters.sort}
          aria-label="Sıralama"
          onChange={submit}
          className="ui-field h-10 w-auto py-0"
        >
          {LISTING_SORTS.map((sort) => (
            <option key={sort} value={sort}>
              {LISTING_SORT_LABELS[sort]}
            </option>
          ))}
        </select>

        {/* Enter in the search field submits; this is for anyone who looks for
            a button, and it keeps the form usable with scripting off. */}
        <button type="submit" className="btn h-10">
          Ara
        </button>

        {active && (
          <Link href="/listings" className="ui-link text-[13px] text-ink-faint">
            Temizle
          </Link>
        )}
      </div>

      {active && (
        <p className="tnum mt-3 text-xs text-ink-faint">
          {shown === 0
            ? "Bu aramaya uyan ilan yok."
            : `${total} ilandan ${shown} tanesi gösteriliyor.`}
        </p>
      )}
    </form>
  );
}
