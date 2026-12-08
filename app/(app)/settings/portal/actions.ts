"use server";

import { revalidatePath } from "next/cache";

import { parseDescriptionLimit } from "@/lib/listings/portals";
import { createClient } from "@/lib/supabase/server";

export type PortalSettingsState = { error: string | null; saved: boolean };

/**
 * Stores the description length every listing is written to.
 *
 * The portal the agent picked is not stored, only the number it stands for.
 * A portal's cap is theirs to move, and a listing written last month must not
 * silently change length the day they do — the agent would have no way to
 * tell why. The preset is a shortcut to a figure, not a subscription to one.
 */
export async function savePortalSettings(
  _previous: PortalSettingsState,
  formData: FormData,
): Promise<PortalSettingsState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") {
    return {
      error: "Oturumunuzun süresi doldu. Tekrar giriş yapın.",
      saved: false,
    };
  }

  const parsed = parseDescriptionLimit(
    String(formData.get("descriptionLimit") ?? ""),
  );
  if (!parsed.ok) return { error: parsed.message, saved: false };

  const { error } = await supabase
    .from("agents")
    .update({ default_description_limit: parsed.limit })
    .eq("id", userId);

  if (error) {
    return { error: "Kaydedilemedi. Lütfen tekrar deneyin.", saved: false };
  }

  revalidatePath("/settings/portal");
  return { error: null, saved: true };
}
