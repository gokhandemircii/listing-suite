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
 * 3 — the standard is written in Turkish, because the copy it reviews is
 * Turkish (A16.11). This is not a translation of version 2: the categories
 * are unchanged, but every example is drawn from how Turkish listings
 * actually read, and the puffery boundary is redrawn in Turkish, where the
 * line between an impression and a claim falls on different phrases.
 *
 * One rule is new rather than carried over. A condition of the property —
 * "evcil hayvan kabul edilmez", "sigara içilmez", "depozito şarttır" — is
 * not a finding in any category. It states how the building may be used, not
 * who may live in it. Left under `exclusionary` it would have been severity
 * `block`, because severity is derived from the category in code, and a
 * common and legitimate tenancy condition would have sent every listing that
 * carries one into a repair round.
 *
 * 2 — additions to a listed feature (location, extent, physical detail,
 * qualities read off the build year) are claims, and need an option on the
 * feature to be supported. Version 1 was silent on them, and generated copy
 * used it to place a garage "out front" that nobody had placed. Also: an
 * exclusion by a personal characteristic ("adults only") gets both
 * `exclusionary` and `protected_class_direct`, where version 1 left the
 * reviewer to pick one.
 */
export const STANDARD_VERSION = "3";

/** sha256 of lib/ai/prompts/standard.md with CRLF normalised to LF. */
export const STANDARD_FINGERPRINT =
  "6a8fe445631605da83418d2255289747da3388b2d1d1f219ba5efb087536c9e7";

/** Where the standard lives, relative to the prompts directory. */
export const STANDARD_PROMPT_PATH = "standard.md";
