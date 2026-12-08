"use server";

import { revalidatePath } from "next/cache";

import { agentProfileColumns, readAgentProfile } from "@/lib/agents/profile";
import { createClient } from "@/lib/supabase/server";

export type ProfileState = { error: string | null; saved: boolean };

/**
 * Changes the agent's own details.
 *
 * These five columns were written once at onboarding and then frozen: no
 * screen could change any of them. The telephone number is the one that hurt
 * — it is printed on every flyer and carried into the texts the model writes
 * — but a name spelt wrong, a currency picked in haste and a unit preference
 * are all permanent in the same way.
 *
 * Nothing stored is rewritten by this. Area is kept in m² and money in minor
 * units whatever the preference says (section 5), so changing the unit
 * changes how figures are read and typed, not a single listing.
 */
export async function saveProfile(
  _previous: ProfileState,
  formData: FormData,
): Promise<ProfileState> {
  const parsed = readAgentProfile(formData);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Girdiğiniz bilgileri kontrol edin.",
      saved: false,
    };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") {
    return {
      error: "Oturumunuzun süresi doldu. Tekrar giriş yapın.",
      saved: false,
    };
  }

  const { error } = await supabase
    .from("agents")
    .update(agentProfileColumns(parsed.data))
    .eq("id", userId);

  if (error) {
    return { error: "Kaydedilemedi. Lütfen tekrar deneyin.", saved: false };
  }

  // The name and the telephone number ride along into every output, and the
  // unit preference decides how areas read on the listing pages.
  revalidatePath("/settings/profile");
  revalidatePath("/listings");
  return { error: null, saved: true };
}
