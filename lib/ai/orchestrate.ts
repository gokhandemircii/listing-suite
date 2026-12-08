import "server-only";

import type { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/types";

import {
  assembleListingOutput,
  bodyCharacterBudget,
  type OutputLanguage,
} from "./assemble";
import type { ListingContext } from "./context";
import { repairText } from "./repair";
import { recordReview, reviewAgainstStandard } from "./standards";
import {
  decideRound,
  MAX_REPAIR_ROUNDS,
  type AssetType,
  type Finding,
} from "./standards-schema";
import { translateText, translationNumberFindings } from "./translate";
import { verifyAgainstListing } from "./verify";
import { mergeFindings } from "./verify-schema";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/** Mirrors the check on assets.source. */
export type AssetSource = "generated" | "repaired" | "edited";

export type GeneratedBody =
  | { ok: true; body: string }
  | { ok: false; message: string };

export type ProduceInput = {
  supabase: ServerClient;
  listingId: string;
  assetType: AssetType;
  context: ListingContext;
  /** The published field's limit, including what the system appends. */
  characterLimit: number;
  /** Round 0. Every output type brings its own. */
  generateInitial: () => Promise<GeneratedBody>;
  /** The accepted body in the shape this output type stores. */
  toContent: (body: string) => Json;
};

export type ProduceResult =
  | {
      ok: true;
      assetId: string;
      body: string;
      /** Body plus the notices the system owns — what gets published. */
      output: string;
      source: AssetSource;
      needsAttention: boolean;
      /** 0 when the first attempt was clean. */
      repairRounds: number;
    }
  | { ok: false; message: string };

/**
 * Runs one output through the chain in section 6.1.
 *
 *   generate → (verify ‖ review) → clean? deliver : repair → …
 *
 * Three properties this function exists to hold:
 *
 * Every round writes its own review row, including the round that ends in a
 * repair. The record is what happened, not a summary of it (K4).
 *
 * A chain that fails part way writes no output row at all (section 7.5). The
 * reviews it already recorded stay, because they are true; the output does not
 * appear, because it was never checked to the end.
 *
 * The output row points at the review that judged the exact text being stored.
 * K11 makes that structural rather than careful: assets.review_id is NOT NULL,
 * so there is no order of operations in which an unchecked output exists.
 */
export async function produceAsset(input: ProduceInput): Promise<ProduceResult> {
  const {
    supabase,
    listingId,
    assetType,
    context,
    characterLimit,
    generateInitial,
    toContent,
  } = input;

  const budget = bodyCharacterBudget(context, characterLimit);

  const initial = await generateInitial();
  if (!initial.ok) return { ok: false, message: initial.message };

  let body = initial.body;

  for (let round = 0; round <= MAX_REPAIR_ROUNDS; round++) {
    // Section 6.1 runs these together. They overlap on purpose: the review can
    // notice an invented claim in passing, verification is guaranteed to.
    const [review, verification] = await Promise.all([
      reviewAgainstStandard(body, context),
      verifyAgainstListing(body, context),
    ]);

    if (!review.ok) return { ok: false, message: review.message };
    if (!verification.ok) return { ok: false, message: verification.message };

    const findings: Finding[] = mergeFindings(
      review.outcome.findings,
      verification.outcome.findings,
    );

    const reviewId = await recordReview(supabase, {
      listingId,
      assetType,
      round,
      inputText: body,
      outcome: {
        status: findings.length === 0 ? "clean" : "issues",
        findings,
        discarded: review.outcome.discarded + verification.outcome.discarded,
      },
      countryCode: context.address.countryCode,
      modelId: review.modelId,
      standardVersion: review.standardVersion,
      language: "tr",
    });

    // No review, no output. There is no fallback here by design (K11).
    if (reviewId === null) {
      return { ok: false, message: "Bu çıktının denetim kaydı yazılamadı." };
    }

    const decision = decideRound(round, findings);

    if (decision.action === "repair") {
      const repaired = await repairText(body, findings, context, budget);
      if (!repaired.ok) {
        // A failed repair leaves the round's review recorded and no output.
        return { ok: false, message: repaired.message };
      }
      body = repaired.text;
      continue;
    }

    const stored = await storeAsset({
      supabase,
      listingId,
      assetType,
      content: toContent(body),
      source: round === 0 ? "generated" : "repaired",
      needsAttention: decision.action === "deliver" ? decision.needsAttention : false,
      reviewId,
    });

    if (stored === null) {
      return { ok: false, message: "Bu çıktı kaydedilemedi. Tekrar deneyin." };
    }

    return {
      ok: true,
      assetId: stored,
      body,
      output: assembleListingOutput(body, context),
      source: round === 0 ? "generated" : "repaired",
      needsAttention:
        decision.action === "deliver" ? decision.needsAttention : false,
      repairRounds: round,
    };
  }

  // decideRound returns "deliver" at the cap, so the loop always returns from
  // inside. This is here so a future change to that function fails loudly.
  return { ok: false, message: "Bu çıktının denetimi tamamlanamadı." };
}

export type EditInput = {
  supabase: ServerClient;
  listingId: string;
  assetType: AssetType;
  context: ListingContext;
  body: string;
  toContent: (body: string) => Json;
};

/**
 * Stores an agent's own edit as a new version (section 5).
 *
 * A new review runs, because K11 requires the stored text to have one and the
 * previous review judged different words. What does NOT run is a repair round:
 * the agent has just decided what this should say, and quietly rewriting their
 * sentence would be the product overruling them. If the edit still carries
 * something blocking, it is stored with the mark and they see it again.
 *
 * The old version is untouched. Versions accumulate; nothing is replaced.
 */
export async function storeEditedAsset(
  input: EditInput,
): Promise<ProduceResult> {
  const { supabase, listingId, assetType, context, body, toContent } = input;

  const [review, verification] = await Promise.all([
    reviewAgainstStandard(body, context),
    verifyAgainstListing(body, context),
  ]);

  if (!review.ok) return { ok: false, message: review.message };
  if (!verification.ok) return { ok: false, message: verification.message };

  const findings = mergeFindings(
    review.outcome.findings,
    verification.outcome.findings,
  );

  const reviewId = await recordReview(supabase, {
    listingId,
    assetType,
    // Round 0: this text has not been repaired, it was written by hand.
    round: 0,
    inputText: body,
    outcome: {
      status: findings.length === 0 ? "clean" : "issues",
      findings,
      discarded: review.outcome.discarded + verification.outcome.discarded,
    },
    countryCode: context.address.countryCode,
    modelId: review.modelId,
    standardVersion: review.standardVersion,
    // Hand editing is a Turkish-side affair: the edit box sits on the Turkish
    // text, and verifyAgainstListing above reads Turkish. An English rendering
    // is re-made from the Turkish rather than edited in place.
    language: "tr",
  });

  if (reviewId === null) {
    return { ok: false, message: "Bu çıktının denetim kaydı yazılamadı." };
  }

  const needsAttention = findings.some((finding) => finding.severity === "block");

  const stored = await storeAsset({
    supabase,
    listingId,
    assetType,
    content: toContent(body),
    source: "edited",
    needsAttention,
    reviewId,
  });

  if (stored === null) {
    return { ok: false, message: "Bu çıktı kaydedilemedi. Tekrar deneyin." };
  }

  return {
    ok: true,
    assetId: stored,
    body,
    output: assembleListingOutput(body, context),
    source: "edited",
    needsAttention,
    repairRounds: 0,
  };
}

async function storeAsset(input: {
  supabase: ServerClient;
  listingId: string;
  assetType: AssetType;
  content: Json;
  source: AssetSource;
  needsAttention: boolean;
  reviewId: string;
  language?: OutputLanguage;
}): Promise<string | null> {
  const language: OutputLanguage = input.language ?? "tr";
  // Editing or regenerating adds a version rather than replacing one, so the
  // history of what was published stays readable.
  //
  // Read-then-insert races: two chains for the same output finishing together
  // (a double submit, two tabs) both read the same latest version and the
  // second insert hits unique (listing_id, type, language, version). Without a
  // retry that output — already paid for — was dropped and reported as failed.
  // On a conflict, read again and take the next number.
  //
  // Each language counts its own versions, which is what the unique constraint
  // says. An English rendering is not a new version of the Turkish text; it is
  // a different output of the same listing, and sharing a counter would make
  // "version 4" mean nothing without also knowing the language.
  for (let attempt = 1; attempt <= MAX_STORE_ATTEMPTS; attempt++) {
    const { data: latest } = await input.supabase
      .from("assets")
      .select("version")
      .eq("listing_id", input.listingId)
      .eq("type", input.assetType)
      .eq("language", language)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { data, error } = await input.supabase
      .from("assets")
      .insert({
        listing_id: input.listingId,
        type: input.assetType,
        language,
        version: (latest?.version ?? 0) + 1,
        content: input.content,
        source: input.source,
        needs_attention: input.needsAttention,
        review_id: input.reviewId,
      })
      .select("id")
      .single();

    if (!error) return data.id;

    if (error.code !== UNIQUE_VIOLATION || attempt === MAX_STORE_ATTEMPTS) {
      console.error(`[ai] could not store ${input.assetType}: ${error.message}`);
      return null;
    }
  }

  return null;
}

/** Postgres' code for a unique constraint violation. */
const UNIQUE_VIOLATION = "23505";

const MAX_STORE_ATTEMPTS = 3;

export type FanOutResult = {
  assetType: AssetType;
  result: ProduceResult;
};

/**
 * Section 7.5: one button, and the output types run in parallel.
 *
 * Each type's own chain is sequential — it has to be, a repair depends on the
 * review before it — but the types do not wait for each other. allSettled
 * rather than all, because a type that throws must not take the others with
 * it: a failed output stays absent and retryable while the rest are written.
 */
export async function produceAssets(
  inputs: readonly ProduceInput[],
): Promise<FanOutResult[]> {
  const settled = await Promise.allSettled(
    inputs.map((input) => produceAsset(input)),
  );

  return settled.map((entry, index) => {
    const assetType = inputs[index]?.assetType as AssetType;

    if (entry.status === "fulfilled") {
      return { assetType, result: entry.value };
    }

    console.error(`[ai] ${assetType} chain threw: ${String(entry.reason)}`);
    return {
      assetType,
      result: { ok: false, message: "Bu çıktı üretilirken bir şeyler ters gitti." },
    };
  });
}

export type TranslateInput = {
  supabase: ServerClient;
  listingId: string;
  assetType: AssetType;
  context: ListingContext;
  /** The published field's limit, including what the system appends. */
  characterLimit: number;
  /** The accepted Turkish body — already reviewed and verified. */
  source: string;
  toContent: (body: string) => Json;
};

/**
 * Renders one accepted output in English, through the same gate.
 *
 *   translate → (numbers ‖ review-against-source) → clean? deliver : repair → …
 *
 * Two things differ from produceAsset, and only two.
 *
 * verifyAgainstListing does not run. It reads Turkish — its extractor, its
 * suffix tolerance, its number words — and pointing it at English prose would
 * report every sentence as unsupported. What replaces it is narrower and
 * stronger: the Turkish source was already checked claim by claim against the
 * listing, so the only new way for the English to be wrong is to say
 * something the source did not. The reviewer is handed both texts and judges
 * exactly that (section 6.2's categories are unchanged), and the figures are
 * compared with no model at all.
 *
 * The round counter starts at 0 again. These are reviews of a different text
 * in a different language, and standards_reviews.language is what tells them
 * apart; continuing the Turkish text's numbering would claim the English is a
 * later state of it.
 */
export async function translateAsset(
  input: TranslateInput,
): Promise<ProduceResult> {
  const {
    supabase,
    listingId,
    assetType,
    context,
    characterLimit,
    source,
    toContent,
  } = input;

  const budget = bodyCharacterBudget(context, characterLimit, "en");

  const translation = await translateText(
    source,
    context,
    assetType,
    budget,
  );
  if (!translation.ok) return { ok: false, message: translation.message };

  let body = translation.text;

  for (let round = 0; round <= MAX_REPAIR_ROUNDS; round++) {
    const review = await reviewAgainstStandard(body, context, source);
    if (!review.ok) return { ok: false, message: review.message };

    // Re-run per round rather than carrying the first result forward: a
    // repair rewrites sentences, and a repair that invents a figure while
    // removing a finding is exactly the failure this catches.
    const numbers = translationNumberFindings(source, body);

    const findings: Finding[] = mergeFindings(review.outcome.findings, numbers);

    const reviewId = await recordReview(supabase, {
      listingId,
      assetType,
      round,
      inputText: body,
      outcome: {
        status: findings.length === 0 ? "clean" : "issues",
        findings,
        discarded: review.outcome.discarded,
      },
      countryCode: context.address.countryCode,
      modelId: review.modelId,
      standardVersion: review.standardVersion,
      language: "en",
    });

    // No review, no output — the English side is not exempt (K11).
    if (reviewId === null) {
      return { ok: false, message: "Bu çıktının denetim kaydı yazılamadı." };
    }

    const decision = decideRound(round, findings);

    if (decision.action === "repair") {
      const repaired = await repairText(body, findings, context, budget, "en");
      if (!repaired.ok) return { ok: false, message: repaired.message };
      body = repaired.text;
      continue;
    }

    const needsAttention =
      decision.action === "deliver" ? decision.needsAttention : false;

    const stored = await storeAsset({
      supabase,
      listingId,
      assetType,
      content: toContent(body),
      source: round === 0 ? "generated" : "repaired",
      needsAttention,
      reviewId,
      language: "en",
    });

    if (stored === null) {
      return { ok: false, message: "Bu çıktı kaydedilemedi. Tekrar deneyin." };
    }

    return {
      ok: true,
      assetId: stored,
      body,
      output: assembleListingOutput(body, context, "en"),
      source: round === 0 ? "generated" : "repaired",
      needsAttention,
      repairRounds: round,
    };
  }

  return { ok: false, message: "Bu çıktının denetimi tamamlanamadı." };
}

/**
 * The English half of section 7.5's one button: the accepted Turkish outputs
 * go out together, isolated from each other the same way.
 */
export async function translateAssets(
  inputs: readonly TranslateInput[],
): Promise<FanOutResult[]> {
  const settled = await Promise.allSettled(
    inputs.map((input) => translateAsset(input)),
  );

  return settled.map((entry, index) => {
    const assetType = inputs[index]?.assetType as AssetType;

    if (entry.status === "fulfilled") {
      return { assetType, result: entry.value };
    }

    console.error(`[ai] ${assetType} translation threw: ${String(entry.reason)}`);
    return {
      assetType,
      result: {
        ok: false,
        message: "Bu çıktı İngilizceye çevrilirken bir şeyler ters gitti.",
      },
    };
  });
}
