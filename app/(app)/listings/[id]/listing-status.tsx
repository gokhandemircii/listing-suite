import {
  LISTING_STATUSES,
  listingStatusLabel,
  type ListingKind,
  type ListingStatus,
} from "@/lib/listings/form";

import { setListingStatus } from "../actions";

/**
 * Where a listing is in its life: draft, published, under offer, sold.
 *
 * It used to be a select buried in the edit form, which meant marking a
 * property sold re-submitted every field and re-wrote every feature. Four
 * buttons and one column now, and the form no longer writes the status at all
 * — otherwise an agent who marked a listing sold and then corrected a typo
 * would publish it again without being told.
 *
 * The consequence is spelt out underneath because it is public: a draft has
 * no property page, 'active' is the only status search engines may index, and
 * the other two put a band across the page (A16.4).
 */
export function ListingStatusControl({
  listingId,
  status,
  kind,
}: {
  listingId: string;
  status: string;
  kind: ListingKind;
}) {
  const current = LISTING_STATUSES.find((value) => value === status) ?? null;

  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      <div className="flex flex-wrap gap-1.5">
        {LISTING_STATUSES.map((value) => (
          <form key={value} action={setListingStatus}>
            <input type="hidden" name="listingId" value={listingId} />
            <input type="hidden" name="status" value={value} />
            <button
              type="submit"
              disabled={value === current}
              aria-current={value === current ? "true" : undefined}
              className={`ui-choice${value === current ? " ui-choice-on" : ""}`}
            >
              {listingStatusLabel(value as ListingStatus, kind)}
            </button>
          </form>
        ))}
      </div>
      <p className="max-w-xs text-xs text-ink-faint sm:text-right">
        {current === "draft"
          ? "Taslakta mülk sayfası kapalı. Yayına alırsanız herkese açılır."
          : current === "active"
            ? "Mülk sayfası herkese açık ve arama motorlarına açık."
            : "Mülk sayfası duruyor ama arama motorlarına kapalı, üstünde bir bant var."}
      </p>
    </div>
  );
}
