"use server";

import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

export type FeedbackState = { error: string | null; sent: boolean };

const payload = z.object({
  message: z.string().trim().min(1, "Önce bir şeyler yazın.").max(4000),
  page: z.string().max(200),
});

/**
 * A message and the path they were on, and nothing else.
 *
 * No category, no severity, no screenshot upload. Asking someone to classify a
 * problem before describing it produces worse descriptions, and during a beta
 * the description is the whole value.
 */
export async function sendFeedback(
  _previous: FeedbackState,
  formData: FormData,
): Promise<FeedbackState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") {
    return { error: "Oturumunuzun süresi doldu. Tekrar giriş yapın.", sent: false };
  }

  const parsed = payload.safeParse({
    message: formData.get("message") ?? "",
    page: String(formData.get("page") ?? "").slice(0, 200),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Önce bir şeyler yazın.",
      sent: false,
    };
  }

  const { error } = await supabase.from("feedback").insert({
    agent_id: userId,
    message: parsed.data.message,
    page: parsed.data.page === "" ? null : parsed.data.page,
  });

  if (error) {
    return { error: "Gönderilemedi. Tekrar deneyin.", sent: false };
  }

  return { error: null, sent: true };
}
