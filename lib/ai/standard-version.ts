/**
 * The version of the writing standard, recorded on every review row.
 *
 * Section 6.2: `standard_version` increases whenever the standard changes, and
 * old rows are never reinterpreted. A finding from version 1 means "version 1
 * said this", and that stays true after version 2 ships — which is the whole
 * value of an append-only record (K4).
 *
 * The fingerprint below is what makes that automatic rather than remembered.
 * ./standard-version.test.ts hashes standard.md and fails when the two drift,
 * so editing the standard without bumping the version cannot pass `npm run
 * check`. Line endings are normalised before hashing: the repo checks out LF
 * on some machines and CRLF on others, and that is not a change to the
 * standard.
 */

export const STANDARD_VERSION = "1";

/** sha256 of lib/ai/prompts/standard.md with CRLF normalised to LF. */
export const STANDARD_FINGERPRINT =
  "a5f91118ec9c815d6775070acdd63fbba5be6b2322dab32538974eb65ad3410e";

/** Where the standard lives, relative to the prompts directory. */
export const STANDARD_PROMPT_PATH = "standard.md";
