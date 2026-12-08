/**
 * How much writing one account may ask for in a day.
 *
 * Found in the pre-launch audit: generation had no ceiling at all, and every
 * run is paid for from the product's own API credit. Decided 2026-09-23: a
 * daily limit for every account now, and an active subscription as well once
 * billing is switched on.
 *
 * Counted in output chains — one per output written, edited or rewritten —
 * because each chain is one generation, review and verification, whatever
 * started it. Ten full sets a day is far past what a working agent needs and
 * a hard stop for anything scripted.
 *
 * A16.9 recorded the ceiling as "70 chains (10 full sets)", which was one
 * figure when a full set was seven outputs. Faz 9 added the WhatsApp message
 * and the parenthetical stopped being true: 70 became eight and three
 * quarter sets. The set size is read from the output list rather than typed
 * here, so "ten full sets" stays the thing that is actually enforced the next
 * time an output type is added.
 *
 * Pure module. The count comes from the caller.
 */

import { TEXT_OUTPUT_TYPES } from "./outputs";

export const OUTPUTS_PER_FULL_SET = TEXT_OUTPUT_TYPES.length;

export const DAILY_FULL_SETS = 10;

export const DAILY_OUTPUT_LIMIT = OUTPUTS_PER_FULL_SET * DAILY_FULL_SETS;

/** A rolling day, so the limit frees up gradually rather than at midnight. */
export const QUOTA_WINDOW_MS = 24 * 60 * 60 * 1000;

export type QuotaDecision = { ok: true } | { ok: false; message: string };

/** What is left in the rolling window. For the readout, not for the gate. */
export function quotaRemaining(usedInWindow: number): number {
  return Math.max(0, DAILY_OUTPUT_LIMIT - usedInWindow);
}

export function checkQuota(usedInWindow: number, requested: number): QuotaDecision {
  if (usedInWindow + requested <= DAILY_OUTPUT_LIMIT) return { ok: true };

  const left = Math.max(0, DAILY_OUTPUT_LIMIT - usedInWindow);
  return {
    ok: false,
    message:
      left === 0
        ? `Günlük sınıra ulaştınız: ${DAILY_FULL_SETS} tam set. Önümüzdeki 24 saat içinde kademeli olarak açılır.`
        : `Bu, günlük sınırı aşar. Önümüzdeki 24 saat içinde ${left} çıktı daha yazılabilir — tek tek yazdırmayı deneyin.`,
  };
}
