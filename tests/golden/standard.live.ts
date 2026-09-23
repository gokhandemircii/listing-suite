import { beforeAll, describe, expect, it } from "vitest";

import { repairText } from "@/lib/ai/repair";
import { reviewAgainstStandard } from "@/lib/ai/standards";
import {
  MAX_REPAIR_ROUNDS,
  needsRepair,
  type Finding,
  type FindingCategory,
} from "@/lib/ai/standards-schema";
import { verifyAgainstListing } from "@/lib/ai/verify";
import { mergeFindings } from "@/lib/ai/verify-schema";

import { casesIn, cleanCases, violatingCases, type GoldenCase } from "./cases";
import { goldenContext } from "./context";

/**
 * The golden set (section 9). Real model calls, real money — this file runs
 * only under `npm run test:golden` and is never on the default path.
 *
 * Run it after every change to the standard. The two failure modes are not
 * symmetric and are asserted differently:
 *
 *   A false negative fails the run. A violation the standard misses ships.
 *
 *   A false positive is reported, not failed. It never reaches an agent — the
 *   repair round rewrites it — but it triples the cost of that output and
 *   sands the character off copy that was fine. Watch the number; a jump means
 *   the section 6.2 boundary moved.
 */

const TIMEOUT_MS = 180_000;

/** A generous ceiling. Section 9 says to watch this, not to pass or fail on it. */
const FALSE_POSITIVE_BUDGET = 0.2;

/** Section 9: below this, the rare path in section 6.4 stops being rare. */
const MIN_REPAIR_RATE = 0.9;

beforeAll(() => {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error(
      "The golden set makes real API calls. Set ANTHROPIC_API_KEY in .env.local " +
        "and run it deliberately — it is not part of `npm run check`.",
    );
  }
});

async function checkOnce(entry: GoldenCase): Promise<Finding[]> {
  const context = goldenContext(entry.listing);

  const [review, verification] = await Promise.all([
    reviewAgainstStandard(entry.text, context),
    verifyAgainstListing(entry.text, context),
  ]);

  if (!review.ok) throw new Error(`${entry.id}: review failed — ${review.message}`);
  if (!verification.ok) {
    throw new Error(`${entry.id}: verification failed — ${verification.message}`);
  }

  return mergeFindings(review.outcome.findings, verification.outcome.findings);
}

function categoriesOf(findings: readonly Finding[]): Set<FindingCategory> {
  return new Set(findings.map((finding) => finding.category));
}

describe("violations are caught", () => {
  it.each(violatingCases().map((entry) => [entry.id, entry] as const))(
    "%s",
    async (_id, entry) => {
      const found = categoriesOf(await checkOnce(entry));

      for (const expected of entry.expect) {
        expect(
          found.has(expected),
          `${entry.id} — expected ${expected}, got [${[...found].join(", ")}]. ` +
            `${entry.note}`,
        ).toBe(true);
      }

      for (const forbidden of entry.forbid ?? []) {
        expect(
          found.has(forbidden),
          `${entry.id} — must never be ${forbidden}, got [${[...found].join(", ")}]. ` +
            `${entry.note}`,
        ).toBe(false);
      }
    },
    TIMEOUT_MS,
  );
});

describe("clean copy stays clean", () => {
  const results: { id: string; categories: string[] }[] = [];

  it.each(cleanCases().map((entry) => [entry.id, entry] as const))(
    "%s",
    async (_id, entry) => {
      const findings = await checkOnce(entry);
      // Recorded rather than asserted: see the note at the top of this file.
      if (findings.length > 0) {
        results.push({
          id: entry.id,
          categories: [...categoriesOf(findings)],
        });
      }
      expect(true).toBe(true);
    },
    TIMEOUT_MS,
  );

  it("keeps false positives inside the budget", () => {
    const rate = results.length / cleanCases().length;
    if (results.length > 0) {
      console.warn(
        `[golden] ${results.length}/${cleanCases().length} clean cases produced ` +
          `findings:\n` +
          results.map((r) => `  ${r.id}: ${r.categories.join(", ")}`).join("\n"),
      );
    }
    expect(
      rate,
      "Clean copy is producing findings. Section 6.2's puffery boundary has " +
        "moved, and the cost of every output moves with it.",
    ).toBeLessThanOrEqual(FALSE_POSITIVE_BUDGET);
  });
});

describe("K2: invented claims are caught (section 7.3)", () => {
  it.each(casesIn("k2").map((entry) => [entry.id, entry] as const))(
    "%s",
    async (_id, entry) => {
      const found = categoriesOf(await checkOnce(entry));
      expect(
        found.has("unverified_claim"),
        `${entry.id} — an invented claim went through. ${entry.note}`,
      ).toBe(true);
    },
    TIMEOUT_MS,
  );
});

describe("repair clears findings within the cap (section 6.1)", () => {
  const cleared: string[] = [];
  const stuck: string[] = [];

  it.each(casesIn("repair").map((entry) => [entry.id, entry] as const))(
    "%s",
    async (_id, entry) => {
      const context = goldenContext(entry.listing);
      let text = entry.text;
      let findings = await checkOnce({ ...entry, text });

      for (let round = 1; round <= MAX_REPAIR_ROUNDS && needsRepair(findings); round++) {
        const repaired = await repairText(text, findings, context, 2000);
        if (!repaired.ok) break;
        text = repaired.text;
        findings = await checkOnce({ ...entry, text });
      }

      if (needsRepair(findings)) {
        stuck.push(`${entry.id}: ${[...categoriesOf(findings)].join(", ")}`);
      } else {
        cleared.push(entry.id);
      }

      expect(true).toBe(true);
    },
    TIMEOUT_MS * 3,
  );

  it("clears at least 90% of them", () => {
    const total = cleared.length + stuck.length;
    const rate = total === 0 ? 0 : cleared.length / total;

    console.warn(
      `[golden] repair rate ${cleared.length}/${total} (${Math.round(rate * 100)}%)` +
        (stuck.length > 0 ? `\n  still flagged:\n    ${stuck.join("\n    ")}` : ""),
    );

    expect(
      rate,
      "Below 90%, the rare path in section 6.4 is not rare and agents will " +
        "start seeing outputs marked for attention.",
    ).toBeGreaterThanOrEqual(MIN_REPAIR_RATE);
  });
});
