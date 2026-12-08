/**
 * Does this stored text still describe the listing it was written from?
 *
 * Every output is written from the listing as it stood at that moment (K2).
 * Change the listing afterwards and the text does not change with it: a
 * corrected price leaves a description quoting the old one, and the stored
 * text looks as finished as it did the day it was written. That is the one
 * failure this product cannot afford, because the agent has no reason to
 * re-read a text they already accepted.
 *
 * `listings.facts_updated_at` (migration 0029) moves only when a column the
 * generators actually read changes — not when a listing is marked sold, not
 * when its description length is set. Compared against the stored row's
 * `created_at`, it answers the question without a model call and without a
 * second copy of the listing data.
 *
 * Photographs are left out of the signal on purpose, and they are not an
 * oversight: a room label does reach one output (the reel script's shot
 * list), but an agent who uploads twenty-five photographs after writing the
 * texts would see all eight flagged, and a warning that fires on a photo
 * upload is a warning that gets ignored before it ever fires on a price.
 * One timestamp cannot say "only the reel script"; that would be a second
 * one, for one output, and it is not worth the noise it would replace.
 *
 * One race it cannot see: an edit made *while* a chain is running. The chain
 * read the old data and writes its row afterwards, so the row looks newer
 * than the change. Catching that would mean storing the moment the context
 * was read, which is a column for a case the agent causes by editing a
 * listing they just asked to be written about.
 */
export function outputIsStale(
  writtenAt: string,
  factsUpdatedAt: string | null | undefined,
): boolean {
  if (!factsUpdatedAt) return false;

  const written = Date.parse(writtenAt);
  const changed = Date.parse(factsUpdatedAt);
  // An unparseable timestamp is not evidence of anything. Saying nothing is
  // the safe direction: a warning nobody can act on teaches the agent to
  // ignore the next one.
  if (Number.isNaN(written) || Number.isNaN(changed)) return false;

  return changed > written;
}

/** How many of the given outputs were written before the current data. */
export function staleCount(
  outputs: readonly { createdAt: string }[],
  factsUpdatedAt: string | null | undefined,
): number {
  return outputs.filter((output) => outputIsStale(output.createdAt, factsUpdatedAt))
    .length;
}
