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
 * 5 — "not steering" was reading as "not a finding".
 * The steering section tells the reviewer that a plain statement about the
 * built environment — "çıkmaz sokakta", "sakin bir sokakta" — does not
 * describe the neighbours, which is right. On version 4 the reviewer took
 * that as a general exemption and stopped looking: the first live run after
 * the Turkish rewrite let "sakin bir sokakta" through entirely, twice, on a
 * listing whose form records nothing about the street. The exemption is now
 * scoped to its own category, with a line saying that a sentence which does
 * not describe the occupant is not thereby supported.
 *
 * 4 — a condition adjective is an impression, not a piece of work.
 * "Bakımlı", "temiz", "özenle kullanılmış" say what the writer saw; they name
 * no event anyone could check, and two people can look at the same flat and
 * disagree. A named job — "yenilendi", "boyandı", "kombi değişti" — implies a
 * date and an invoice, and stays a claim. The golden run on version 3 read
 * "Son derece bakımlı" as a block-level unverified claim, which is how a
 * false positive rate of 47% was reached: copy that was fine went to repair.
 *
 * 2 — additions to a listed feature (location, extent, physical detail,
 * qualities read off the build year) are claims, and need an option on the
 * feature to be supported. Version 1 was silent on them, and generated copy
 * used it to place a garage "out front" that nobody had placed. Also: an
 * exclusion by a personal characteristic ("adults only") gets both
 * `exclusionary` and `protected_class_direct`, where version 1 left the
 * reviewer to pick one.
 */
export const STANDARD_VERSION = "5";

/** sha256 of lib/ai/prompts/standard.md with CRLF normalised to LF. */
export const STANDARD_FINGERPRINT =
  "2114548b1a0d4dff80207ae5d878fd4219ae9064ab989519b7c5743a8328d51a";

/** Where the standard lives, relative to the prompts directory. */
export const STANDARD_PROMPT_PATH = "standard.md";

/**
 * The addendum read alongside the standard when the copy under review is an
 * English rendering of Turkish copy that already passed.
 *
 * It does not change the standard, so it does not move STANDARD_VERSION: the
 * categories, the severities and the puffery boundary are the ones above, and
 * a Turkish review at version 4 means the same thing before and after this
 * file existed. What it adds is where `unverified_claim` is measured from —
 * the source text rather than the listing — which is a procedure for a second
 * reading, not a different rule.
 *
 * It is fingerprinted all the same. An addendum that drifts without anyone
 * noticing is exactly as bad as a standard that does.
 */
export const TRANSLATION_REVIEW_PROMPT_PATH = "translation-review.md";

/** sha256 of lib/ai/prompts/translation-review.md with CRLF normalised. */
export const TRANSLATION_REVIEW_FINGERPRINT =
  "d92261e09d8c298831334cb008f6e54bb0f76972a7f2c5d9e88c5f2e1ba02575";
