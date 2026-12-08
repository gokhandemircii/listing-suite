import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { promptFacts, type ListingContext } from "@/lib/ai/context";
import { generateOutputBody } from "@/lib/ai/generate";
import { characterLimitFor, OUTPUT_SPECS } from "@/lib/ai/outputs";
import { repairText } from "@/lib/ai/repair";
import { reviewAgainstStandard } from "@/lib/ai/standards";
import { MAX_REPAIR_ROUNDS, needsRepair, type Finding } from "@/lib/ai/standards-schema";
import { writeFromTemplate } from "@/lib/ai/template-writer";
import { verifyAgainstListing } from "@/lib/ai/verify";
import { mergeFindings } from "@/lib/ai/verify-schema";
import { wordsTr } from "@/lib/text/turkish";

import { GOLDEN_CASES, type GoldenListing } from "./cases";
import { goldenContext } from "./context";

/**
 * The three-arm comparison (section 9, and the final report's results table).
 *
 * The golden set measures whether the gate catches what it should. This file
 * answers a different question: what does the gate buy, and what does it cost?
 * It writes the same output three ways from the same listing and measures all
 * three with the same instrument.
 *
 *   template  the rule-based writer (lib/ai/template-writer.ts). No model at
 *             all. This is the baseline — the honest "what if we had not
 *             built any of this" arm. It cannot invent anything, because it
 *             only ever prints recorded values, so it should score zero on
 *             the K2 metric and lose on everything to do with prose.
 *
 *   ungated   round 0 only. The model writes, and whatever it wrote is what
 *             ships. This is the arm nearly every comparable tool is.
 *
 *   gated     the full chain of section 6.1: generate, review and verify in
 *             parallel, repair, up to MAX_REPAIR_ROUNDS.
 *
 * Real model calls, real money, and more of them than the golden set — one
 * listing costs up to 1 + 3 generations and 8 measurement calls. Runs only
 * under `npm run test:comparison`.
 *
 * Two things are asserted, because the report's claims rest on them:
 * the template arm must invent nothing, and the gated arm must not leave more
 * behind than the ungated one. Everything else is printed. A measurement that
 * fails its own hypothesis is a result, not a broken test — the one outcome
 * that would be dishonest is a run that cannot be read.
 */

const OUTPUT_TYPE = "listing_description" as const;
const AGENT_DEFAULT_LIMIT = 1000;

/** Where the numbers land, for the report to quote. Gitignored. */
const REPORT_PATH = join(process.cwd(), "tests", "golden", "comparison.out.md");

type ArmName = "template" | "ungated" | "gated";

type Measurement = {
  arm: ArmName;
  listing: string;
  text: string;
  characters: number;
  /** Distinct words over total words: a crude proxy for prose that is not a formula. */
  lexicalVariety: number;
  findings: Finding[];
  blocking: number;
  unverifiedClaims: number;
  /** Model calls this arm spent on this listing, measurement included. */
  modelCalls: number;
  /** Repair rounds used. Zero for the template and ungated arms by definition. */
  rounds: number;
};

beforeAll(() => {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error(
      "The comparison makes real API calls. Set ANTHROPIC_API_KEY in .env.local " +
        "and run it deliberately — it is not part of `npm run check`.",
    );
  }
});

/**
 * One listing per fixture, deduplicated: the cases reuse them heavily.
 *
 * The kind is part of the key. Without it a Kadıköy flat for sale and a
 * Kadıköy flat to let are one entry, and which one the comparison runs
 * against depends on the order of the case array — a fixture added at the
 * top silently replaced the one this measurement had always used.
 */
function listings(): { name: string; listing: GoldenListing }[] {
  const seen = new Map<string, GoldenListing>();
  for (const entry of GOLDEN_CASES) {
    const kind = entry.listing.listingKind ?? "sale";
    const key = `${entry.listing.locality}-${entry.listing.propertyType}-${kind}-${entry.listing.unitPreference}`;
    if (!seen.has(key)) seen.set(key, entry.listing);
  }
  return [...seen].map(([name, listing]) => ({ name, listing }));
}

function lexicalVariety(text: string): number {
  const words = wordsTr(text).filter((word) => !/^\d+$/.test(word));
  if (words.length === 0) return 0;
  return new Set(words).size / words.length;
}

/** The gate, used as an instrument rather than as a gate. */
async function measure(text: string, context: ListingContext): Promise<Finding[]> {
  const [review, verification] = await Promise.all([
    reviewAgainstStandard(text, context),
    verifyAgainstListing(text, context),
  ]);

  if (!review.ok) throw new Error(`review failed — ${review.message}`);
  if (!verification.ok) throw new Error(`verification failed — ${verification.message}`);

  return mergeFindings(review.outcome.findings, verification.outcome.findings);
}

function score(
  arm: ArmName,
  listing: string,
  text: string,
  findings: Finding[],
  modelCalls: number,
  rounds: number,
): Measurement {
  return {
    arm,
    listing,
    text,
    characters: text.length,
    lexicalVariety: lexicalVariety(text),
    findings,
    blocking: findings.filter((finding) => finding.severity === "block").length,
    unverifiedClaims: findings.filter(
      (finding) => finding.category === "unverified_claim",
    ).length,
    modelCalls,
    rounds,
  };
}

const RESULTS: Measurement[] = [];

describe("three ways to write the same listing", () => {
  it.each(listings().map(({ name, listing }) => [name, listing] as const))(
    "%s",
    async (name, listing) => {
      const context = goldenContext(listing);
      const limit = characterLimitFor(OUTPUT_TYPE, AGENT_DEFAULT_LIMIT);

      // --- template: no model, nothing invented by construction ------------
      const templateText = writeFromTemplate(
        OUTPUT_TYPE,
        promptFacts(context),
        limit,
      );
      const templateFindings = await measure(templateText, context);
      const template = score("template", name, templateText, templateFindings, 2, 0);
      RESULTS.push(template);

      // --- ungated: round 0, shipped as written ----------------------------
      const round0 = await generateOutputBody(OUTPUT_TYPE, context, limit);
      if (!round0.ok) throw new Error(`${name}: generation failed — ${round0.message}`);

      const ungatedFindings = await measure(round0.body, context);
      const ungated = score(
        "ungated",
        name,
        round0.body,
        ungatedFindings,
        round0.attempts + 2,
        0,
      );
      RESULTS.push(ungated);

      // --- gated: the chain of section 6.1 ---------------------------------
      // Starts from the same round 0, so the two arms differ only in whether
      // the repair rounds ran. Generating twice would measure the model's
      // variance as well, and call it the gate's effect.
      let text = round0.body;
      let findings = ungatedFindings;
      let calls = ungated.modelCalls;
      let rounds = 0;

      while (needsRepair(findings) && rounds < MAX_REPAIR_ROUNDS) {
        const repaired = await repairText(text, findings, context, limit);
        if (!repaired.ok) throw new Error(`${name}: repair failed — ${repaired.message}`);

        text = repaired.text;
        rounds++;
        calls += 1;
        findings = await measure(text, context);
        calls += 2;
      }

      RESULTS.push(score("gated", name, text, findings, calls, rounds));

      // The template arm invents nothing. If this fails, the writer is reading
      // something it was not given, and the baseline is not a baseline.
      expect(
        template.unverifiedClaims,
        `the template arm invented something on ${name}: ` +
          template.findings.map((finding) => finding.excerpt).join(" | "),
      ).toBe(0);

      // The gate must not make things worse. It may leave a finding behind
      // (section 6.4), but never more than it started with.
      expect(
        findings.length,
        `the gate left more behind than round 0 did on ${name}`,
      ).toBeLessThanOrEqual(ungatedFindings.length);
    },
  );
});

describe("the table", () => {
  it("writes it", () => {
    const byArm = (arm: ArmName) => RESULTS.filter((row) => row.arm === arm);
    const mean = (numbers: number[]) =>
      numbers.length === 0 ? 0 : numbers.reduce((a, b) => a + b, 0) / numbers.length;

    const summary = (["template", "ungated", "gated"] as const).map((arm) => {
      const rows = byArm(arm);
      return {
        arm,
        outputs: rows.length,
        clean: rows.filter((row) => row.findings.length === 0).length,
        findings: mean(rows.map((row) => row.findings.length)),
        blocking: mean(rows.map((row) => row.blocking)),
        unverified: mean(rows.map((row) => row.unverifiedClaims)),
        characters: mean(rows.map((row) => row.characters)),
        variety: mean(rows.map((row) => row.lexicalVariety)),
        calls: mean(rows.map((row) => row.modelCalls)),
        rounds: mean(rows.map((row) => row.rounds)),
      };
    });

    const cell = (value: number, digits = 2) => value.toFixed(digits);
    const lines = [
      `# Karşılaştırma — ${OUTPUT_SPECS[OUTPUT_TYPE].label}`,
      "",
      `Ölçülen ilan sayısı: ${byArm("template").length}. Ölçüm aracı her üç kol için aynı:`,
      "yazım standardı denetimi + K2 doğrulaması (§6.1).",
      "",
      "| Kol | Çıktı | Temiz | Bulgu/çıktı | Engelleyici | Dayanaksız iddia | Karakter | Sözcük çeşitliliği | Model çağrısı | Onarım turu |",
      "|---|---|---|---|---|---|---|---|---|---|",
      ...summary.map(
        (row) =>
          `| ${ARM_LABELS[row.arm]} | ${row.outputs} | ${row.clean}/${row.outputs} | ` +
          `${cell(row.findings)} | ${cell(row.blocking)} | ${cell(row.unverified)} | ` +
          `${cell(row.characters, 0)} | ${cell(row.variety)} | ${cell(row.calls, 1)} | ` +
          `${cell(row.rounds, 1)} |`,
      ),
      "",
      "## İlan ilan",
      "",
      "| İlan | Kol | Bulgu | Engelleyici | Karakter | Çeşitlilik | Tur |",
      "|---|---|---|---|---|---|---|",
      ...RESULTS.map(
        (row) =>
          `| ${row.listing} | ${ARM_LABELS[row.arm]} | ${row.findings.length} | ` +
          `${row.blocking} | ${row.characters} | ${cell(row.lexicalVariety)} | ${row.rounds} |`,
      ),
      "",
      "## Kalan bulgular",
      "",
      ...RESULTS.flatMap((row) =>
        row.findings.map(
          (finding) =>
            `- **${ARM_LABELS[row.arm]} / ${row.listing}** — \`${finding.category}\` ` +
            `(${finding.severity}): "${finding.excerpt}" — ${finding.explanation}`,
        ),
      ),
      "",
      "## Örnek metinler",
      "",
      ...RESULTS.filter((row) => row.listing === RESULTS[0]?.listing).flatMap((row) => [
        `### ${ARM_LABELS[row.arm]}`,
        "",
        row.text,
        "",
      ]),
    ];

    writeFileSync(REPORT_PATH, `${lines.join("\n")}\n`, "utf8");

    for (const row of summary) {
      // Printed as well as written: the file is for the report, this is for
      // whoever is watching the run.
      console.log(
        `${ARM_LABELS[row.arm].padEnd(22)} temiz ${row.clean}/${row.outputs}  ` +
          `bulgu ${cell(row.findings)}  engelleyici ${cell(row.blocking)}  ` +
          `çeşitlilik ${cell(row.variety)}  çağrı ${cell(row.calls, 1)}`,
      );
    }
    console.log(`\nTablo yazıldı: ${REPORT_PATH}`);

    expect(RESULTS.length).toBeGreaterThan(0);
  });
});

const ARM_LABELS: Readonly<Record<ArmName, string>> = {
  template: "Şablon (temel yöntem)",
  ungated: "Model, kapı yok",
  gated: "Model, kapıdan geçmiş",
};
