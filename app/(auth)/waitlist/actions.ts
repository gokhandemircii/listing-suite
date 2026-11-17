"use server";

import { z } from "zod";

import { COUNTRY_CODES } from "@/lib/geo/countries";
import { createClient } from "@/lib/supabase/server";

export type WaitlistState = { error: string | null; joined: boolean };

const payload = z.object({
  email: z.email("Geçerli bir e-posta adresi girin."),
  countryCode: z.string(),
  note: z.string().max(500),
});

export async function joinWaitlist(
  _previous: WaitlistState,
  formData: FormData,
): Promise<WaitlistState> {
  const parsed = payload.safeParse({
    email: String(formData.get("email") ?? "").trim(),
    countryCode: String(formData.get("countryCode") ?? "").trim(),
    note: String(formData.get("note") ?? "").trim(),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Girdiğiniz bilgileri kontrol edin.",
      joined: false,
    };
  }

  const countryCode = parsed.data.countryCode.toUpperCase();

  const supabase = await createClient();
  const { error } = await supabase.from("waitlist").insert({
    email: parsed.data.email.toLowerCase(),
    country_code: COUNTRY_CODES.has(countryCode) ? countryCode : null,
    note: parsed.data.note === "" ? null : parsed.data.note,
  });

  // A duplicate address is reported as success on purpose. The table has no
  // SELECT policy so the list cannot be read, and answering "you are already
  // on it" would turn this form into a way of testing whether a given address
  // signed up.
  if (error && error.code !== "23505") {
    return { error: "Şu anda eklenemedi. Tekrar deneyin.", joined: false };
  }

  return { error: null, joined: true };
}
