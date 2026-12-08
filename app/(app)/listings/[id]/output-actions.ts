"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { promptFacts } from "@/lib/ai/context";
import { generateOutputBody } from "@/lib/ai/generate";
import { isToneSlug, type ToneSlug } from "@/lib/ai/tone";
import { loadListingContext } from "@/lib/ai/load-context";
import { modelMode } from "@/lib/ai/model-mode";
import {
  produceAssets,
  storeEditedAsset,
  translateAssets,
  type ProduceInput,
  type TranslateInput,
} from "@/lib/ai/orchestrate";
import {
  characterLimitFor,
  isTextOutputType,
  OUTPUT_SPECS,
  TEXT_OUTPUT_TYPES,
  type TextOutputType,
} from "@/lib/ai/outputs";
import { checkQuota, QUOTA_WINDOW_MS, type QuotaDecision } from "@/lib/ai/quota";
import { writeFromTemplate } from "@/lib/ai/template-writer";
import {
  DEFAULT_DESCRIPTION_LIMIT,
  parseDescriptionLimit,
} from "@/lib/listings/portals";
import { createClient } from "@/lib/supabase/server";

import { loadLatestOutputs } from "../outputs-queries";

export type OutputsState = {
  /** One message per output that did not make it. */
  failures: { type: string; message: string }[];
  error: string | null;
  /** Routes the agent to /settings/disclosure rather than just refusing (K7). */
  needsDisclosure: boolean;
  /**
   * Template-mode output: written from the listing without a model, shown
   * and not stored. See /lib/ai/model-mode.ts for why these never reach
   * `assets`.
   */
  preview: { type: string; label: string; body: string }[];
  /** Which notice the preview carries: no key at all, or a model it could not reach. */
  previewReason: "no_key" | "unreachable" | null;
};

const EMPTY_OUTPUTS_STATE: OutputsState = {
  failures: [],
  error: null,
  needsDisclosure: false,
  preview: [],
  previewReason: null,
};

function failure(error: string): OutputsState {
  return { ...EMPTY_OUTPUTS_STATE, error };
}

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  return typeof userId === "string" ? { supabase, userId } : null;
}

/**
 * The daily ceiling, checked before any model is called. Every output chain
 * records a round-0 review, so the count needs no table of its own; RLS keeps
 * it to the caller's own listings.
 */
async function withinQuota(
  supabase: Awaited<ReturnType<typeof createClient>>,
  requested: number,
): Promise<QuotaDecision> {
  const since = new Date(Date.now() - QUOTA_WINDOW_MS).toISOString();
  const { count, error } = await supabase
    .from("standards_reviews")
    .select("id", { count: "exact", head: true })
    .eq("round", 0)
    .gte("reviewed_at", since);

  // Fail closed: a count that could not be read is not permission to spend.
  if (error || count === null) {
    return { ok: false, message: "Bir şeyler ters gitti. Birazdan tekrar deneyin." };
  }
  return checkQuota(count, requested);
}

/**
 * The character limit for one output.
 *
 * Only the listing description is configurable per agent (section 7.2); the
 * rest carry the ceiling their format imposes.
 */
function limitFor(type: TextOutputType, descriptionLimit: number): number {
  return characterLimitFor(type, descriptionLimit);
}

/**
 * The description length this listing is written to.
 *
 * Section 7.2: the agent's own figure, overridden per listing. The override
 * is null far more often than not, and null means "follow the account" rather
 * than "1000" — a listing that has never been given a length of its own must
 * change when the account's portal profile changes, and one that has been
 * given a length must not.
 */
async function descriptionLimitFor(
  supabase: Awaited<ReturnType<typeof createClient>>,
  listingId: string,
  userId: string,
): Promise<number> {
  const [{ data: agent }, { data: listing }] = await Promise.all([
    supabase
      .from("agents")
      .select("default_description_limit")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("listings")
      .select("description_limit")
      .eq("id", listingId)
      .maybeSingle(),
  ]);

  return (
    listing?.description_limit ??
    agent?.default_description_limit ??
    DEFAULT_DESCRIPTION_LIMIT
  );
}

const generatePayload = z.object({
  listingId: z.string().uuid(),
  /** Absent means all of them — section 7.5's one button. */
  only: z.string().optional(),
  /** Absent means the ordinary register. */
  tone: z.string().optional(),
});

/**
 * Section 7.5. One button, and the output types run in parallel.
 *
 * Each type's own chain is sequential, because a repair depends on the review
 * before it. A type that fails is reported and left absent; the others are
 * written. There is no all-or-nothing here — an agent who gets five of six
 * outputs is better off than one who gets none.
 */
export async function generateOutputs(
  _previous: OutputsState,
  formData: FormData,
): Promise<OutputsState> {
  const current = await session();
  if (!current) return failure("Oturumunuzun süresi doldu. Tekrar giriş yapın.");

  const parsed = generatePayload.safeParse({
    listingId: formData.get("listingId"),
    only: formData.get("only") ?? undefined,
    tone: formData.get("tone") ?? undefined,
  });
  if (!parsed.success) return failure("İlan bulunamadı.");

  // An unknown register is the ordinary one rather than an error: the tone is
  // only a way of asking for a second version, and refusing the whole
  // generation over a stale form value would cost the agent the output.
  const tone: ToneSlug =
    parsed.data.tone && isToneSlug(parsed.data.tone)
      ? parsed.data.tone
      : "default";

  const loaded = await loadListingContext(
    current.supabase,
    parsed.data.listingId,
    current.userId,
  );

  if (!loaded.ok) {
    if (loaded.reason === "missing_disclosure") {
      return {
        ...EMPTY_OUTPUTS_STATE,
        needsDisclosure: true,
        error:
          "Önce zorunlu bilgi bloğunuzu tanımlayın — ürettiğiniz her metnin altına basılır.",
      };
    }
    return failure("İlan bulunamadı.");
  }

  const descriptionLimit = await descriptionLimitFor(
    current.supabase,
    parsed.data.listingId,
    current.userId,
  );
  const context = loaded.context;

  const types: TextOutputType[] =
    parsed.data.only && isTextOutputType(parsed.data.only)
      ? [parsed.data.only]
      : [...TEXT_OUTPUT_TYPES];

  // Template mode writes nothing and calls nothing, so it spends no quota:
  // the ceiling exists to bound model spend (A16.9), and there is none here.
  const preview = () =>
    types.map((type) => ({
      type,
      label: OUTPUT_SPECS[type].label,
      body: writeFromTemplate(type, promptFacts(context), limitFor(type, descriptionLimit)),
    }));

  if (modelMode() === "template") {
    return { ...EMPTY_OUTPUTS_STATE, preview: preview(), previewReason: "no_key" };
  }

  const quota = await withinQuota(current.supabase, types.length);
  if (!quota.ok) return failure(quota.message);

  const inputs: ProduceInput[] = types.map((type) => {
    const characterLimit = limitFor(type, descriptionLimit);
    return {
      supabase: current.supabase,
      listingId: parsed.data.listingId,
      assetType: type,
      context,
      characterLimit,
      generateInitial: async () => {
        const generated = await generateOutputBody(
          type,
          context,
          characterLimit,
          tone,
        );
        return generated.ok
          ? { ok: true as const, body: generated.body }
          : { ok: false as const, message: generated.message };
      },
      toContent: (body) => ({ ...OUTPUT_SPECS[type].parse(body) }),
    };
  });

  const results = await produceAssets(inputs);

  const failures = results
    .filter((entry) => !entry.result.ok)
    .map((entry) => ({
      type: OUTPUT_SPECS[entry.assetType as TextOutputType]?.label ?? entry.assetType,
      message: entry.result.ok ? "" : entry.result.message,
    }));

  revalidatePath(`/listings/${parsed.data.listingId}`);

  // A configured key is not a reachable model: it expires, the account runs
  // out, the API has an outage. Until now that produced a list of failures
  // and nothing else, which is the same empty screen template mode was built
  // to prevent — it only ever checked whether a key was SET. When nothing at
  // all came back, the preview is shown alongside the failures, never in
  // place of them.
  const everythingFailed = failures.length === results.length && results.length > 0;

  return {
    failures,
    error: null,
    needsDisclosure: false,
    preview: everythingFailed ? preview() : [],
    previewReason: everythingFailed ? "unreachable" : null,
  };
}

/**
 * The agent read the marked line and decided it stands (section 6.4).
 *
 * A new version, pointing at the SAME review: the text has not changed by a
 * character, so a fresh check would spend money to return the answer already
 * on file. The record stays honest — something was found, and a person
 * accepted it. It has to be a new version because assets has no UPDATE policy.
 */
export async function acceptOutput(formData: FormData): Promise<void> {
  const current = await session();
  if (!current) return;

  const listingId = String(formData.get("listingId") ?? "");
  const type = String(formData.get("type") ?? "");
  if (listingId === "" || !isTextOutputType(type)) return;

  const { data: latest } = await current.supabase
    .from("assets")
    .select("content, version, review_id")
    .eq("listing_id", listingId)
    .eq("type", type)
    .eq("language", "tr")
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!latest) return;

  await current.supabase.from("assets").insert({
    listing_id: listingId,
    type,
    language: "tr",
    version: latest.version + 1,
    content: latest.content,
    source: "edited",
    needs_attention: false,
    review_id: latest.review_id,
  });

  revalidatePath(`/listings/${listingId}`);
}

const editPayload = z.object({
  listingId: z.string().uuid(),
  type: z.string().refine(isTextOutputType),
  body: z.string().trim().min(1).max(8000),
});

/**
 * The agent rewrote it themselves (section 5, section 6.4).
 *
 * A new check runs, because K11 requires the stored text to have one and the
 * old review judged different words. A repair round does not: they have just
 * decided what this should say.
 */
export async function editOutput(
  _previous: OutputsState,
  formData: FormData,
): Promise<OutputsState> {
  const current = await session();
  if (!current) return failure("Oturumunuzun süresi doldu. Tekrar giriş yapın.");

  const parsed = editPayload.safeParse({
    listingId: formData.get("listingId"),
    type: formData.get("type"),
    body: formData.get("body"),
  });
  if (!parsed.success) return failure("Kaydetmeden önce bir şeyler yazın.");

  const loaded = await loadListingContext(
    current.supabase,
    parsed.data.listingId,
    current.userId,
  );
  if (!loaded.ok) return failure("İlan bulunamadı.");

  const type = parsed.data.type as TextOutputType;

  // An edit runs a review and a verification of its own, so it counts.
  const quota = await withinQuota(current.supabase, 1);
  if (!quota.ok) return failure(quota.message);

  const result = await storeEditedAsset({
    supabase: current.supabase,
    listingId: parsed.data.listingId,
    assetType: type,
    context: loaded.context,
    body: parsed.data.body,
    toContent: (body) => ({ ...OUTPUT_SPECS[type].parse(body) }),
  });

  if (!result.ok) return failure(result.message);

  revalidatePath(`/listings/${parsed.data.listingId}`);
  return EMPTY_OUTPUTS_STATE;
}

const translatePayload = z.object({
  listingId: z.string().uuid(),
  /** Absent means every output that exists in Turkish. */
  only: z.string().optional(),
});

/**
 * Renders the accepted Turkish outputs in English (A16.13).
 *
 * The source is what is stored, not what a model writes here: only an output
 * that already exists in Turkish can be translated, because the English
 * inherits its correctness from a text that has been verified claim by claim
 * (section 7.3) and reviewed against the standard. Nothing to inherit from,
 * nothing to translate — and saying so is more useful than quietly writing a
 * second, unverified description.
 *
 * Template mode has no English half. A rule-based writer producing English
 * sentences from Turkish listing data would be a second writer to maintain
 * for a preview that is never stored anyway (K11).
 */
export async function translateOutputs(
  _previous: OutputsState,
  formData: FormData,
): Promise<OutputsState> {
  const current = await session();
  if (!current) return failure("Oturumunuzun süresi doldu. Tekrar giriş yapın.");

  const parsed = translatePayload.safeParse({
    listingId: formData.get("listingId"),
    only: formData.get("only") ?? undefined,
  });
  if (!parsed.success) return failure("İlan bulunamadı.");

  if (modelMode() === "template") {
    return failure(
      "İngilizce çıktı için bir model anahtarı gerekiyor; şu an şablon modundasınız.",
    );
  }

  const loaded = await loadListingContext(
    current.supabase,
    parsed.data.listingId,
    current.userId,
  );

  if (!loaded.ok) {
    if (loaded.reason === "missing_disclosure") {
      return {
        ...EMPTY_OUTPUTS_STATE,
        needsDisclosure: true,
        error:
          "Önce zorunlu bilgi bloğunuzu tanımlayın — ürettiğiniz her metnin altına basılır.",
      };
    }
    return failure("İlan bulunamadı.");
  }

  const descriptionLimit = await descriptionLimitFor(
    current.supabase,
    parsed.data.listingId,
    current.userId,
  );

  const turkish = await loadLatestOutputs(
    current.supabase,
    parsed.data.listingId,
    "tr",
  );

  const wanted: TextOutputType[] =
    parsed.data.only && isTextOutputType(parsed.data.only)
      ? [parsed.data.only]
      : [...TEXT_OUTPUT_TYPES];

  const inputs: TranslateInput[] = wanted.flatMap((type) => {
    const source = turkish[type];
    if (!source) return [];
    return [
      {
        supabase: current.supabase,
        listingId: parsed.data.listingId,
        assetType: type,
        context: loaded.context,
        characterLimit: limitFor(type, descriptionLimit),
        source: source.content.body,
        toContent: (body: string) => ({ ...OUTPUT_SPECS[type].parse(body) }),
      },
    ];
  });

  if (inputs.length === 0) {
    return failure("Önce Türkçe çıktıları üretin; İngilizce onlardan çevrilir.");
  }

  // A translation chain records its own round-0 review, so it counts against
  // the same ceiling for the same reason (A16.9).
  const quota = await withinQuota(current.supabase, inputs.length);
  if (!quota.ok) return failure(quota.message);

  const results = await translateAssets(inputs);

  const failures = results
    .filter((entry) => !entry.result.ok)
    .map((entry) => ({
      type: OUTPUT_SPECS[entry.assetType as TextOutputType]?.label ?? entry.assetType,
      message: entry.result.ok ? "" : entry.result.message,
    }));

  revalidatePath(`/listings/${parsed.data.listingId}`);

  return { ...EMPTY_OUTPUTS_STATE, failures };
}

const limitPayload = z.object({
  listingId: z.string().uuid(),
  /** Empty means "follow the account" — the column goes back to null. */
  descriptionLimit: z.string(),
});

/**
 * Sets, or clears, this listing's own description length (section 7.2).
 *
 * Nothing is regenerated here. The number decides what the next generation
 * is written to, and the readout under each card recomputes against it, so an
 * agent who lowers the limit sees at once which stored text no longer fits —
 * without three model calls they did not ask for.
 */
export async function setDescriptionLimit(
  _previous: OutputsState,
  formData: FormData,
): Promise<OutputsState> {
  const current = await session();
  if (!current) return failure("Oturumunuzun süresi doldu. Tekrar giriş yapın.");

  const parsed = limitPayload.safeParse({
    listingId: formData.get("listingId"),
    descriptionLimit: formData.get("descriptionLimit"),
  });
  if (!parsed.success) return failure("İlan bulunamadı.");

  const raw = parsed.data.descriptionLimit.trim();
  let value: number | null = null;

  if (raw !== "") {
    const limit = parseDescriptionLimit(raw);
    if (!limit.ok) return failure(limit.message);
    value = limit.limit;
  }

  const { error } = await current.supabase
    .from("listings")
    .update({ description_limit: value })
    .eq("id", parsed.data.listingId)
    .eq("agent_id", current.userId);

  if (error) return failure("Kaydedilemedi. Lütfen tekrar deneyin.");

  revalidatePath(`/listings/${parsed.data.listingId}`);
  return EMPTY_OUTPUTS_STATE;
}
