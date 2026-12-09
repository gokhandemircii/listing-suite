/**
 * Reading what the review model returned, and deciding what it means.
 *
 * Pure module: no API key, no database. The half of the standards engine that
 * can be wrong in interesting ways — a category that does not exist, an
 * excerpt the model invented, a status that disagrees with its own findings —
 * is all here, where it can be tested for nothing.
 */

import { z } from "zod";

/** The nine outputs of section 7.2. Mirrors the check on standards_reviews. */
export const ASSET_TYPES = [
  "listing_description",
  "short_description",
  "social_caption",
  "reel_script",
  "email",
  "flyer",
  "landing_page",
  "viewing_invite",
  "whatsapp_message",
] as const;

export type AssetType = (typeof ASSET_TYPES)[number];

export const FINDING_CATEGORIES = [
  "protected_class_direct",
  "occupant_targeting",
  "proxy_language",
  "exclusionary",
  "steering",
  "unverified_claim",
] as const;

export type FindingCategory = (typeof FINDING_CATEGORIES)[number];

export const FINDING_SEVERITIES = ["block", "warn", "info"] as const;
export type FindingSeverity = (typeof FINDING_SEVERITIES)[number];

/** Section 6.2. The severity a category carries is fixed, not the model's call. */
export const CATEGORY_SEVERITY: Readonly<
  Record<FindingCategory, FindingSeverity>
> = {
  protected_class_direct: "block",
  exclusionary: "block",
  unverified_claim: "block",
  occupant_targeting: "warn",
  proxy_language: "warn",
  steering: "warn",
};

export type Finding = {
  category: FindingCategory;
  severity: FindingSeverity;
  excerpt: string;
  explanation: string;
  suggestion: string | null;
};

export type ReviewOutcome = {
  status: "clean" | "issues";
  findings: Finding[];
  /**
   * Findings that were returned but thrown away — a category that does not
   * exist, or an excerpt that is not in the reviewed text. Counted rather than
   * hidden: a run where this climbs is a prompt problem, not a copy problem.
   */
  discarded: number;
};

const responseSchema = z.object({
  status: z.string().optional(),
  findings: z
    .array(
      z.object({
        category: z.string(),
        severity: z.string().optional(),
        excerpt: z.string(),
        explanation: z.string(),
        suggestion: z.string().nullish(),
      }),
    )
    .default([]),
});

export class ReviewParseError extends Error {}

/**
 * Models sometimes wrap JSON in a fence even when told not to, and sometimes
 * add a sentence before it. Recovering from that is cheaper than a retry.
 */
function extractJson(raw: string): string {
  const trimmed = raw.trim();

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced?.[1]) return fenced[1].trim();

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start !== -1 && end > start) return trimmed.slice(start, end + 1);

  return trimmed;
}

/**
 * Whitespace and quote characters are the two things a model reliably changes
 * when quoting. Neither changes which span was meant, so neither should cause
 * a finding to be thrown away.
 */
function normalizeForMatching(text: string): string {
  return text
    .replace(/[‘’‛]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    // Turkish rules, or the fold is not symmetrical: the default maps "I" to
    // "i" while leaving "ı" alone, so a model quoting "ışıklı" would not be
    // found in a text that wrote "Işıklı" and the finding would be thrown
    // away as unquotable.
    .toLocaleLowerCase("tr");
}

function isCategory(value: string): value is FindingCategory {
  return (FINDING_CATEGORIES as readonly string[]).includes(value);
}

function isSeverity(value: string): value is FindingSeverity {
  return (FINDING_SEVERITIES as readonly string[]).includes(value);
}

/**
 * Turns the model's reply into findings that are safe to store and act on.
 *
 * Two things are decided here rather than taken on trust:
 *
 * `status` is computed from the findings. A model that returns "clean"
 * alongside three findings has contradicted itself, and the findings are the
 * part with evidence attached.
 *
 * `severity` comes from the category, per section 6.2, not from the model.
 * Severity decides whether a repair round runs and therefore what this costs;
 * letting it drift request to request would make the repair rate unmeasurable.
 * The exception is `info`, which the model may assign to any category to say
 * "I am not sure" — that is a statement about confidence, and it is the one
 * the model is best placed to make.
 */
export function parseReviewResponse(
  raw: string,
  reviewedText: string,
): ReviewOutcome {
  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJson(raw));
  } catch {
    throw new ReviewParseError("Review response was not JSON");
  }

  const envelope = responseSchema.safeParse(parsed);
  if (!envelope.success) {
    throw new ReviewParseError("Review response did not match the schema");
  }

  const haystack = normalizeForMatching(reviewedText);
  const findings: Finding[] = [];
  let discarded = 0;

  for (const candidate of envelope.data.findings) {
    if (!isCategory(candidate.category)) {
      discarded++;
      continue;
    }

    const excerpt = candidate.excerpt.trim();
    const explanation = candidate.explanation.trim();
    if (excerpt === "" || explanation === "") {
      discarded++;
      continue;
    }

    // An excerpt that is not in the text cannot be repaired against, and a
    // suggestion attached to it would rewrite something that was never said.
    if (!haystack.includes(normalizeForMatching(excerpt))) {
      discarded++;
      continue;
    }

    const claimed = candidate.severity ?? "";
    const severity: FindingSeverity =
      isSeverity(claimed) && claimed === "info"
        ? "info"
        : CATEGORY_SEVERITY[candidate.category];

    const suggestion = candidate.suggestion?.trim();

    findings.push({
      category: candidate.category,
      severity,
      excerpt,
      explanation,
      suggestion: suggestion ? suggestion : null,
    });
  }

  return {
    status: findings.length === 0 ? "clean" : "issues",
    findings,
    discarded,
  };
}

/**
 * Section 6.1: a hard ceiling of two repair rounds.
 *
 * Exported so the orchestrator counts against the same number this file was
 * written for, and so a change to it is a change in one place. There is no
 * configuration hook and no "just one more round" path: an unbounded loop over
 * a model that keeps almost fixing something is how a listing costs twenty
 * pounds to write.
 */
export const MAX_REPAIR_ROUNDS = 2;

/**
 * Section 6.1: `warn` triggers a repair as surely as `block` does. The agent
 * never sees findings, so "let the user decide" is not one of the options —
 * we fix it. `info` is recorded and changes nothing.
 */
export function needsRepair(findings: readonly Finding[]): boolean {
  return findings.some(
    (finding) => finding.severity === "block" || finding.severity === "warn",
  );
}

/**
 * Section 6.4: after the last repair round, a remaining `block` is what marks
 * an output for the agent's attention. A remaining `warn` is not.
 */
export function hasBlocking(findings: readonly Finding[]): boolean {
  return findings.some((finding) => finding.severity === "block");
}

export type RoundDecision =
  /** Findings are gone, or only `info` remains. Write the output. */
  | { action: "accept" }
  /** Something repairable is left and a round is available. */
  | { action: "repair" }
  /**
   * Section 6.4. The rounds are spent and something is still there. The output
   * is delivered either way — we are not an auditor — but a surviving `block`
   * marks it for the agent's eye.
   */
  | { action: "deliver"; needsAttention: boolean };

/**
 * The whole control flow of section 6.1, in one place and with no I/O.
 *
 * `round` is the round that just produced these findings: 0 is the first
 * generation, 1 and 2 are the repairs. The cap is not a suggestion — once
 * MAX_REPAIR_ROUNDS is reached the answer is always "deliver", whatever is
 * still in the list.
 */
export function decideRound(
  round: number,
  findings: readonly Finding[],
): RoundDecision {
  if (!needsRepair(findings)) return { action: "accept" };
  if (round < MAX_REPAIR_ROUNDS) return { action: "repair" };
  return { action: "deliver", needsAttention: hasBlocking(findings) };
}
