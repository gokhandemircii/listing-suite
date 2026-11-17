"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { COUNTRY_CODES } from "@/lib/geo/countries";
import { CURRENCY_CODES } from "@/lib/money/currencies";
import { createClient } from "@/lib/supabase/server";

/**
 * Codes are checked against the generated lists, not just against a shape.
 * The database enforces `^[A-Z]{2}$`, which would happily accept "XX" — and an
 * unrecognised country silently falls through to the free-text disclosure
 * block (K7) instead of the template the agent expected.
 */
const profile = z.object({
  fullName: z.string().trim().min(1, "Adınızı ve soyadınızı girin.").max(120),
  countryCode: z
    .string()
    .refine((value) => COUNTRY_CODES.has(value), "Bir ülke seçin."),
  currencyCode: z
    .string()
    .refine((value) => CURRENCY_CODES.has(value), "Bir para birimi seçin."),
  unitPreference: z.enum(["metric", "imperial"]),
  phone: z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : value))
    .refine(
      (value) => value === null || /^\+[1-9]\d{1,14}$/.test(value),
      "Uluslararası biçimde yazın: + ve ülke kodu ile başlasın.",
    ),
});

export type OnboardingState = { error: string | null };

export async function completeOnboarding(
  _previous: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const parsed = profile.safeParse({
    fullName: formData.get("fullName"),
    countryCode: formData.get("countryCode"),
    currencyCode: formData.get("currencyCode"),
    unitPreference: formData.get("unitPreference"),
    phone: formData.get("phone") ?? "",
  });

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
    full_name: parsed.data.fullName,
    country_code: parsed.data.countryCode,
    currency_code: parsed.data.currencyCode,
    unit_preference: parsed.data.unitPreference,
    phone: parsed.data.phone,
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
