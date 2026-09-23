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
 * started it. Ten full sets of seven a day is far past what a working agent
 * needs and a hard stop for anything scripted.
 *
 * Pure module. The count comes from the caller.
 */

export const OUTPUTS_PER_FULL_SET = 7;

export const DAILY_FULL_SETS = 10;

export const DAILY_OUTPUT_LIMIT = OUTPUTS_PER_FULL_SET * DAILY_FULL_SETS;

/** A rolling day, so the limit frees up gradually rather than at midnight. */
export const QUOTA_WINDOW_MS = 24 * 60 * 60 * 1000;

export type QuotaDecision = { ok: true } | { ok: false; message: string };

export function checkQuota(usedInWindow: number, requested: number): QuotaDecision {
  if (usedInWindow + requested <= DAILY_OUTPUT_LIMIT) return { ok: true };

  const left = Math.max(0, DAILY_OUTPUT_LIMIT - usedInWindow);
  return {
    ok: false,
    message:
      left === 0
        ? `You have reached today's limit of ${DAILY_FULL_SETS} full sets of outputs. It frees up over the next 24 hours.`
        : `That would go past today's limit. ${left} ${left === 1 ? "output" : "outputs"} can still be written in the next 24 hours — try writing them one at a time.`,
  };
}
