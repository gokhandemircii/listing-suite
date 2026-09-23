"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { generateOutputBody } from "@/lib/ai/generate";
import { loadListingContext } from "@/lib/ai/load-context";
import {
  produceAssets,
  storeEditedAsset,
  type ProduceInput,
} from "@/lib/ai/orchestrate";
import {
  characterLimitFor,
  isTextOutputType,
  OUTPUT_SPECS,
  TEXT_OUTPUT_TYPES,
  type TextOutputType,
} from "@/lib/ai/outputs";
import { checkQuota, QUOTA_WINDOW_MS, type QuotaDecision } from "@/lib/ai/quota";
import { createClient } from "@/lib/supabase/server";

export type OutputsState = {
  /** One message per output that did not make it. */
  failures: { type: string; message: string }[];
  error: string | null;
  /** Routes the agent to /settings/disclosure rather than just refusing (K7). */
  needsDisclosure: boolean;
};

const EMPTY_OUTPUTS_STATE: OutputsState = {
  failures: [],
  error: null,
  needsDisclosure: false,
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
    return { ok: false, message: "Something went wrong. Please try again in a moment." };
  }
  return checkQuota(count, requested);
}

/**
 * The character limit for one output.
 *
 * Only the listing description is configurable per agent (section 7.2); the
 * rest carry the ceiling their format imposes.
 */
function limitFor(type: TextOutputType, agentDefault: number): number {
  return characterLimitFor(type, agentDefault);
}

const generatePayload = z.object({
  listingId: z.string().uuid(),
  /** Absent means all of them — section 7.5's one button. */
  only: z.string().optional(),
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
  if (!current) return failure("Your session expired. Sign in again.");

  const parsed = generatePayload.safeParse({
    listingId: formData.get("listingId"),
    only: formData.get("only") ?? undefined,
  });
  if (!parsed.success) return failure("That listing could not be found.");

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
          "Add your disclosure block first — it is printed under everything you generate.",
      };
    }
    return failure("That listing could not be found.");
  }

  const { data: agent } = await current.supabase
    .from("agents")
    .select("default_description_limit")
    .eq("id", current.userId)
    .maybeSingle();

  const agentDefault = agent?.default_description_limit ?? 1000;
  const context = loaded.context;

  const types: TextOutputType[] =
    parsed.data.only && isTextOutputType(parsed.data.only)
      ? [parsed.data.only]
      : [...TEXT_OUTPUT_TYPES];

  const quota = await withinQuota(current.supabase, types.length);
  if (!quota.ok) return failure(quota.message);

  const inputs: ProduceInput[] = types.map((type) => {
    const characterLimit = limitFor(type, agentDefault);
    return {
      supabase: current.supabase,
      listingId: parsed.data.listingId,
      assetType: type,
      context,
      characterLimit,
      generateInitial: async () => {
        const generated = await generateOutputBody(type, context, characterLimit);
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

  return { failures, error: null, needsDisclosure: false };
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
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!latest) return;

  await current.supabase.from("assets").insert({
    listing_id: listingId,
    type,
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
  if (!current) return failure("Your session expired. Sign in again.");

  const parsed = editPayload.safeParse({
    listingId: formData.get("listingId"),
    type: formData.get("type"),
    body: formData.get("body"),
  });
  if (!parsed.success) return failure("Write something before saving.");

  const loaded = await loadListingContext(
    current.supabase,
    parsed.data.listingId,
    current.userId,
  );
  if (!loaded.ok) return failure("That listing could not be found.");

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
