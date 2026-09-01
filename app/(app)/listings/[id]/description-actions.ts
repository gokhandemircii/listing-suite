"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { generateListingDescription } from "@/lib/ai/generate";
import { loadListingContext } from "@/lib/ai/load-context";
import { produceAsset, storeEditedAsset } from "@/lib/ai/orchestrate";
import { createClient } from "@/lib/supabase/server";

export type DescriptionState = {
  output: string | null;
  characterCount: number | null;
  /** Section 6.4. The rare path where something survived both repair rounds. */
  needsAttention: boolean;
  error: string | null;
  /** Routes the agent to /settings/disclosure rather than just refusing (K7). */
  needsDisclosure: boolean;
};

const EMPTY_DESCRIPTION_STATE: DescriptionState = {
  output: null,
  characterCount: null,
  needsAttention: false,
  error: null,
  needsDisclosure: false,
};

const payload = z.object({
  listingId: z.string().uuid(),
  // Portals cap descriptions at different lengths; the agent's default lives
  // on their profile and this overrides it for one listing (section 7.2).
  characterLimit: z.coerce.number().int().min(250).max(4000),
});

function failure(error: string): DescriptionState {
  return { ...EMPTY_DESCRIPTION_STATE, error };
}

/**
 * The agent has read the marked line and decided it stands (section 6.4).
 *
 * A new version is written rather than the old one edited — assets has no
 * UPDATE policy, so append is the only way the mark can clear, which is the
 * design working rather than a workaround.
 *
 * It points at the SAME review. The text has not changed by a character, so a
 * fresh check would spend money to return the answer already on file, and the
 * record stays honest: the check found something, and a person accepted it.
 */
export async function acceptDescription(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (typeof claims?.claims?.sub !== "string") return;

  const listingId = String(formData.get("listingId") ?? "");
  if (listingId === "") return;

  const { data: current } = await supabase
    .from("assets")
    .select("content, version, review_id")
    .eq("listing_id", listingId)
    .eq("type", "listing_description")
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!current) return;

  await supabase.from("assets").insert({
    listing_id: listingId,
    type: "listing_description",
    version: current.version + 1,
    content: current.content,
    source: "edited",
    needs_attention: false,
    review_id: current.review_id,
  });

  revalidatePath(`/listings/${listingId}`);
}

const editPayload = z.object({
  listingId: z.string().uuid(),
  body: z.string().trim().min(1).max(8000),
});

/**
 * The agent rewrote the line themselves (section 5, section 6.4).
 *
 * A new check runs, because K11 requires the stored text to have one and the
 * previous review judged different words. A repair round does not: they have
 * just decided what this should say.
 */
export async function editDescription(
  _previous: DescriptionState,
  formData: FormData,
): Promise<DescriptionState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") {
    return failure("Your session expired. Sign in again.");
  }

  const parsed = editPayload.safeParse({
    listingId: formData.get("listingId"),
    body: formData.get("body"),
  });
  if (!parsed.success) return failure("Write something before saving.");

  const loaded = await loadListingContext(supabase, parsed.data.listingId, userId);
  if (!loaded.ok) return failure("That listing could not be found.");

  const result = await storeEditedAsset({
    supabase,
    listingId: parsed.data.listingId,
    assetType: "listing_description",
    context: loaded.context,
    body: parsed.data.body,
    toContent: (body) => ({ body }),
  });

  if (!result.ok) return failure(result.message);

  revalidatePath(`/listings/${parsed.data.listingId}`);

  return {
    output: result.output,
    characterCount: result.output.length,
    needsAttention: result.needsAttention,
    error: null,
    needsDisclosure: false,
  };
}

export async function generateDescription(
  _previous: DescriptionState,
  formData: FormData,
): Promise<DescriptionState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") {
    return failure("Your session expired. Sign in again.");
  }

  const parsed = payload.safeParse({
    listingId: formData.get("listingId"),
    characterLimit: formData.get("characterLimit"),
  });
  if (!parsed.success) {
    return failure("Set a length between 250 and 4000 characters.");
  }

  const loaded = await loadListingContext(supabase, parsed.data.listingId, userId);

  if (!loaded.ok) {
    if (loaded.reason === "missing_disclosure") {
      // Section 7.5: generation does not start without the block. The refusal
      // is a route, not a dead end.
      return {
        ...EMPTY_DESCRIPTION_STATE,
        needsDisclosure: true,
        error:
          "Add your disclosure block first — it is printed under everything you generate.",
      };
    }
    return failure("That listing could not be found.");
  }

  const context = loaded.context;
  const characterLimit = parsed.data.characterLimit;

  const result = await produceAsset({
    supabase,
    listingId: parsed.data.listingId,
    assetType: "listing_description",
    context,
    characterLimit,
    generateInitial: async () => {
      const generated = await generateListingDescription(context, characterLimit);
      return generated.ok
        ? { ok: true as const, body: generated.body }
        : { ok: false as const, message: generated.message };
    },
    toContent: (body) => ({ body }),
  });

  if (!result.ok) return failure(result.message);

  revalidatePath(`/listings/${parsed.data.listingId}`);

  return {
    output: result.output,
    characterCount: result.output.length,
    needsAttention: result.needsAttention,
    error: null,
    needsDisclosure: false,
  };
}
