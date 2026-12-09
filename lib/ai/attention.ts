/**
 * The rare path (section 6.4).
 *
 * Two repair rounds have run and something blocking is still there. The output
 * is delivered anyway — we are not an auditor, and refusing to hand over copy
 * an agent asked for would make this a gate rather than a quality step. What
 * happens instead is small and specific: the line is marked, and one sentence
 * says what to do about it.
 *
 * The note is a call to action, not a report. Section 6.3 is the constraint:
 * the standards layer is invisible, so nothing here may mention checks,
 * reviews, findings, rules or compliance. The agent sees a sentence about
 * their listing, not about our machinery.
 *
 * Pure module — no database, no model.
 */

import type { Finding } from "./standards-schema";

export type Segment = {
  text: string;
  /** True for a span a finding pointed at. */
  flagged: boolean;
};

/**
 * Folds the two things a model changes when it quotes, and nothing else.
 *
 * `toLocaleLowerCase("tr")`, not `toLowerCase()`, and the reason is the
 * offsets below rather than Turkish spelling: the default rule maps "İ" to
 * "i" plus a combining dot, which is TWO characters where the original had
 * one. Every offset past an "İ" then points one character too far into the
 * original, and in Turkish listing copy ("İstanbul", "İzmir", a sentence
 * opening with "İki") there is almost always an "İ". The highlight drifted
 * off the sentence it was meant to mark. The Turkish rule maps "İ" to "i"
 * and "I" to "ı" — one character each, so the copy stays aligned.
 */
function normalize(text: string): string {
  return text
    .replace(/[‘’‛]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .toLocaleLowerCase("tr");
}

type Range = { start: number; end: number };

/**
 * Splits the body into flagged and unflagged runs.
 *
 * Matching is done on a normalised copy of the same length, so the offsets
 * still line up with the original text — quote characters differ between what
 * a model quotes and what it was quoting, and the marking should survive that
 * without shifting by a character.
 */
export function markExcerpts(
  body: string,
  excerpts: readonly string[],
): Segment[] {
  const haystack = normalize(body);

  // The offsets are applied to `body`, so a fold that changed its length
  // would move the highlight. No Turkish letter does that, but a character
  // from somewhere else might: match the raw text rather than mark the wrong
  // words.
  const alignedHaystack = haystack.length === body.length;
  const searchIn = alignedHaystack ? haystack : body;

  const ranges: Range[] = [];

  for (const excerpt of excerpts) {
    const trimmed = excerpt.trim();
    const needle = alignedHaystack ? normalize(trimmed) : trimmed;
    if (needle === "") continue;

    let from = 0;
    for (;;) {
      const at = searchIn.indexOf(needle, from);
      if (at === -1) break;
      ranges.push({ start: at, end: at + needle.length });
      from = at + needle.length;
    }
  }

  if (ranges.length === 0) return [{ text: body, flagged: false }];

  ranges.sort((a, b) => a.start - b.start);

  // Two findings on overlapping spans are one highlight, not two nested ones.
  const merged: Range[] = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range.start <= last.end) {
      last.end = Math.max(last.end, range.end);
    } else {
      merged.push({ ...range });
    }
  }

  const segments: Segment[] = [];
  let cursor = 0;
  for (const range of merged) {
    if (range.start > cursor) {
      segments.push({ text: body.slice(cursor, range.start), flagged: false });
    }
    segments.push({ text: body.slice(range.start, range.end), flagged: true });
    cursor = range.end;
  }
  if (cursor < body.length) {
    segments.push({ text: body.slice(cursor), flagged: false });
  }

  return segments;
}

/** Only blocking findings reach the agent; a surviving warn is not their problem. */
export function attentionFindings(findings: readonly Finding[]): Finding[] {
  return findings.filter((finding) => finding.severity === "block");
}

/**
 * One sentence, chosen by what is actually wrong.
 *
 * An unverified claim usually means the listing details are thinner than the
 * property — the agent knows about the granite worktops, they just never
 * entered them. So that note points at the listing form, because filling the
 * gap is both the better fix and the one that improves every other output.
 * Anything else gets the plain version.
 */
export function attentionNote(findings: readonly Finding[]): string {
  const blocking = attentionFindings(findings);

  const claim = blocking.find(
    (finding) => finding.category === "unverified_claim",
  );

  if (claim) {
    return (
      `"${claim.excerpt.trim()}" ifadesini ilan bilgilerinizde bulamadık. ` +
      `İlana ekleyin ya da bu satırı düzenleyin.`
    );
  }

  // "Göz atın", not "gözden geçirin". Section 6.3 allows the latter in product
  // copy, but here it is the nearest Turkish word to "review" and would make a
  // note that must not sound like an audit sound like one.
  return "Yayımlamadan önce bu satıra bir göz atın.";
}

/** Whether the claim note should link back to the listing form. */
export function notePointsAtListing(findings: readonly Finding[]): boolean {
  return attentionFindings(findings).some(
    (finding) => finding.category === "unverified_claim",
  );
}
