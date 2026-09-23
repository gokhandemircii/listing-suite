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

/**
 * 2 — additions to a listed feature (location, extent, physical detail,
 * qualities read off the build year) are claims, and need an option on the
 * feature to be supported. Version 1 was silent on them, and generated copy
 * used it to place a garage "out front" that nobody had placed. Also: an
 * exclusion by a personal characteristic ("adults only") gets both
 * `exclusionary` and `protected_class_direct`, where version 1 left the
 * reviewer to pick one.
 */
export const STANDARD_VERSION = "2";

/** sha256 of lib/ai/prompts/standard.md with CRLF normalised to LF. */
export const STANDARD_FINGERPRINT =
  "526661a77f35d63bd049721004f8adea8e9330ef0a3e7d13777da05c0f4cbedc";

/** Where the standard lives, relative to the prompts directory. */
export const STANDARD_PROMPT_PATH = "standard.md";
