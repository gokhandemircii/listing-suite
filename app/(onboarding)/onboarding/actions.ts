"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  agentProfileColumns,
  readAgentProfile,
} from "@/lib/agents/profile";
import { createClient } from "@/lib/supabase/server";

export type OnboardingState = { error: string | null };

export async function completeOnboarding(
  _previous: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const parsed = readAgentProfile(formData);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Girdiğiniz bilgileri kontrol edin." };
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (typeof userId !== "string") redirect("/login");

  // id is set from the verified token, never from the form. The RLS insert
  // policy checks the same thing, so a forged id fails twice.
  const { error } = await supabase.from("agents").insert({
    id: userId,
    ...agentProfileColumns(parsed.data),
  });

  if (error) {
    // The invite is spent here, not at signup (migration 0018). An account
    // made without one — or with one that has since run out — stops here.
    if (error.message.includes("invite_required")) {
      return {
        error:
          "Hesabınızda kullanılabilir bir davet kodu yok. Listing Suite kapalı betada — bekleme listesine katılın, size bir kod gönderelim.",
      };
    }
    return { error: "Profiliniz kaydedilemedi. Lütfen tekrar deneyin." };
  }

  revalidatePath("/", "layout");
  redirect("/listings");
}
