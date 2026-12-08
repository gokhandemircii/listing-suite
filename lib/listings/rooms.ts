/**
 * The Turkish room pattern, as a form shortcut.
 *
 * Every listing in Turkey is advertised as "3+1" — three bedrooms plus a
 * living room — and the form asked for "Yatak odası" and "Toplam oda" as two
 * separate boxes. The agent knew one number and had to compute two, and the
 * second one is a sum they have no reason to think in: 3+1 is four rooms, and
 * typing 1 into "Toplam oda" is the obvious mistake.
 *
 * Nothing new is stored. The two columns stay the source of truth (section 5)
 * and the extractor and the verifier already read the pattern this way —
 * `readRoomPattern` returns beds 3, rooms 4. This is the same arithmetic,
 * done where the agent types instead of in their head.
 *
 * Pure module.
 */

import { readRoomPattern } from "@/lib/text/turkish";

export type RoomFields = { beds: string; rooms: string };

/**
 * Reads "3+1" into the two fields.
 *
 * Returns null for anything that is not the pattern, including a bare number:
 * "3" on its own is ambiguous — three bedrooms or three rooms in total — and
 * guessing would fill a box the agent did not fill.
 */
export function parseRoomPattern(input: string): RoomFields | null {
  const cleaned = input.trim();
  if (cleaned === "") return null;

  // Anchored, unlike the verifier's version: this is a whole field, not prose,
  // so "3+1 daire" here means the agent is still typing something else.
  if (!/^\d{1,2}\s*\+\s*\d{1,2}$/.test(cleaned)) return null;

  const read = readRoomPattern(cleaned);
  if (!read) return null;
  if (read.beds < 1 || read.rooms < read.beds) return null;

  return { beds: String(read.beds), rooms: String(read.rooms) };
}

/**
 * Writes the two fields back as "3+1", so the shortcut shows what is recorded
 * rather than only what was last typed into it.
 *
 * Empty when the pair cannot be said that way: no bedrooms, fewer total rooms
 * than bedrooms, or a fractional count. Those are all legitimate entries —
 * they are simply not a Turkish room pattern, and inventing one for them
 * would put a figure on screen that nobody entered.
 */
export function formatRoomPattern(fields: RoomFields): string {
  const beds = Number(fields.beds.trim().replace(",", "."));
  const rooms = Number(fields.rooms.trim().replace(",", "."));

  if (!Number.isInteger(beds) || !Number.isInteger(rooms)) return "";
  if (beds < 1 || rooms <= beds) return "";

  return `${beds}+${rooms - beds}`;
}
