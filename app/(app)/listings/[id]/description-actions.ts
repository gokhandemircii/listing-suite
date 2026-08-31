"use server";

import { z } from "zod";

import { generateListingDescription } from "@/lib/ai/generate";
import { loadListingContext } from "@/lib/ai/load-context";
import { createClient } from "@/lib/supabase/server";

export type DescriptionState = {
  output: string | null;
  characterCount: number | null;
  error: string | null;
  /** Routes the agent to /settings/disclosure rather than just refusing (K7). */
  needsDisclosure: boolean;
};

// A "use server" module may only export async functions, so the empty state
// lives with the component that starts from it rather than here.
const EMPTY_DESCRIPTION_STATE: DescriptionState = {
  output: null,
  characterCount: null,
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

  const context = await loadListingContext(
    supabase,
    parsed.data.listingId,
    userId,
  );

  if (!context.ok) {
    if (context.reason === "missing_disclosure") {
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

  const result = await generateListingDescription(
    context.context,
    parsed.data.characterLimit,
  );

  if (!result.ok) return failure(result.message);

  // Deliberately not written to `assets`. A row there requires the review that
  // records how it was checked (K11), and that check does not exist yet — so
  // this is a preview the agent copies, not a stored output. Persisting
  // arrives with the rest of the pipeline.
  return {
    output: result.output,
    characterCount: result.characterCount,
    error: null,
    needsDisclosure: false,
  };
}
