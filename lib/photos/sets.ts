/**
 * How a listing's photos are ordered and what may be drawn on them.
 *
 * Two rules meet here. K5: the portal set carries no overlay of any kind, and
 * leads with the front of the building. K6: a photo a third party virtually
 * staged is labelled wherever it appears in marketing, and the label cannot be
 * turned off.
 *
 * Pure module. The download and rendering side of the split is phase 3; what
 * lives here is the part both sides have to agree on.
 */

export type PhotoForSet = {
  id: string;
  storagePath: string;
  sortOrder: number;
  createdAt: string;
  isFrontExterior: boolean;
  isVirtuallyStaged: boolean;
  roomLabel: string | null;
};

/**
 * What the photo grid renders: a stored photo plus a short-lived signed URL,
 * since the bucket is private and nothing is served from it directly.
 */
export type PhotoView = {
  id: string;
  url: string | null;
  roomLabel: string | null;
  isFrontExterior: boolean;
  isVirtuallyStaged: boolean;
};

/**
 * Front exterior first, then the agent's own order.
 *
 * created_at breaks ties because sort_order is not unique — reordering swaps
 * values and a swap has an intermediate state. Two photos sharing a number is
 * ordinary, not an error.
 */
export function orderPhotos(photos: readonly PhotoForSet[]): PhotoForSet[] {
  return [...photos].sort((a, b) => {
    if (a.isFrontExterior !== b.isFrontExterior) return a.isFrontExterior ? -1 : 1;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

/**
 * K5. Nothing is added to a portal photo — no watermark, no logo, no contact
 * details, no text, and no staging label either: the label belongs in the
 * listing copy, which is where a portal expects to read it.
 */
export function portalSet(photos: readonly PhotoForSet[]): PhotoForSet[] {
  return orderPhotos(photos);
}

export type MarketingPhoto = PhotoForSet & {
  /** K6. Never false for a staged photo, and not a user preference. */
  requiresStagedLabel: boolean;
};

export function marketingSet(photos: readonly PhotoForSet[]): MarketingPhoto[] {
  return orderPhotos(photos).map((photo) => ({
    ...photo,
    requiresStagedLabel: photo.isVirtuallyStaged,
  }));
}

/** The line added to listing copy when any photo was staged (K6). */
export const VIRTUALLY_STAGED_NOTICE =
  "Bu ilandaki bazı fotoğraflar sanal olarak döşenmiştir.";

/**
 * The same notice for an English rendering of the copy.
 *
 * Written here rather than translated at run time for the reason K6 gives: a
 * standard notice a model paraphrased stops being a standard notice. The
 * disclosure block (K7) is NOT given the same treatment — it carries a trade
 * name and a licence number, and those are printed as the agent entered them
 * whatever language the copy is in.
 */
export const VIRTUALLY_STAGED_NOTICE_EN =
  "Some photographs in this listing have been virtually staged.";

export function needsStagedNotice(photos: readonly PhotoForSet[]): boolean {
  return photos.some((photo) => photo.isVirtuallyStaged);
}

/**
 * K5 again, as a question the rest of the app can ask: a portal set without a
 * front exterior first is not ready to send.
 */
export function missingFrontExterior(photos: readonly PhotoForSet[]): boolean {
  return photos.length > 0 && !photos.some((photo) => photo.isFrontExterior);
}
