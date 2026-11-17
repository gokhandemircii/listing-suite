"use client";

import { deleteListing } from "../actions";

/**
 * Deleting a listing removes its outputs, every version of them, its photos
 * and the records of how they were checked, and none of it comes back. One
 * click used to do all of that; now the agent confirms first.
 */
export function DeleteListing({ listingId, address }: { listingId: string; address: string }) {
  return (
    <form
      action={deleteListing}
      onSubmit={(event) => {
        if (!window.confirm(`${address} silinsin mi? Çıktıları ve fotoğrafları da silinir, bu işlem geri alınamaz.`)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="listingId" value={listingId} />
      <button
        type="submit"
        className="text-sm text-red-600 underline underline-offset-4 dark:text-red-400"
      >
        Bu ilanı sil
      </button>
    </form>
  );
}
