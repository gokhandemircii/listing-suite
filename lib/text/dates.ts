/**
 * Dates as an agent in Turkey reads them.
 *
 * Timestamps are stored in UTC (section 8) and this is where they stop being
 * UTC. The zone is written out rather than left to the machine, for one
 * reason: these strings are rendered on the server and again in the browser,
 * and a client in another zone would hydrate a different sentence than the
 * one the server sent. The market is Turkey (A16.11), so the zone is not a
 * guess — and when that stops being true, this is the one line to change.
 */

const ZONE = "Europe/Istanbul";

/** "8 Aralık 2026" */
export function formatDateTr(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: ZONE,
  });
}

/** "8 Aralık 2026 21:14" — for anything there can be several of in a day. */
export function formatDateTimeTr(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: ZONE,
  });
}
