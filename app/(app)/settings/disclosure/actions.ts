"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { missingRequiredFields, renderDisclosure } from "@/lib/disclosures/render";
import { templateFor } from "@/lib/disclosures/templates";
import { createClient } from "@/lib/supabase/server";

const payload = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("template"),
    countryCode: z.string().regex(/^[A-Z]{2}$/),
    values: z.record(z.string(), z.string().max(200)),
  }),
  z.object({
    mode: z.literal("free_text"),
    text: z.string().trim().min(1, "Basılmasını istediğiniz bloğu yazın.").max(2000),
  }),
]);

export type DisclosureState = { error: string | null; saved: boolean };

export async function saveDisclosure(
  _previous: DisclosureState,
  formData: FormData,
): Promise<DisclosureState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") {
    return { error: "Oturumunuzun süresi doldu. Tekrar giriş yapın.", saved: false };
  }

  const mode = formData.get("mode");
  const countryCode = String(formData.get("countryCode") ?? "");

  // Field values are read from the template definition, not from whatever the
  // form posted, so an extra input someone injects never reaches the database.
  const values: Record<string, string> = {};
  if (mode === "template") {
    for (const field of templateFor(countryCode)?.fields ?? []) {
      values[field.key] = String(formData.get(`field_${field.key}`) ?? "").trim();
    }
  }

  const parsed = payload.safeParse(
    mode === "template"
      ? { mode: "template", countryCode, values }
      : { mode: "free_text", text: formData.get("freeText") ?? "" },
  );

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Girdiğiniz bilgileri kontrol edin.",
      saved: false,
    };
  }

  if (parsed.data.mode === "template") {
    const missing = missingRequiredFields(
      parsed.data.countryCode,
      parsed.data.values,
    );
    if (missing.length > 0) {
      return { error: `Şu alanlar eksik: ${missing.join(", ")}.`, saved: false };
    }
  }

  const renderedBlock = renderDisclosure(parsed.data);
  if (renderedBlock.length === 0) {
    return { error: "Blok boş çıktı. Bilgilerinizi girin.", saved: false };
  }

  const { error } = await supabase.from("agent_disclosures").upsert(
    {
      agent_id: userId,
      template_country:
        parsed.data.mode === "template" ? parsed.data.countryCode : null,
      fields: parsed.data.mode === "template" ? parsed.data.values : {},
      free_text: parsed.data.mode === "free_text" ? parsed.data.text : null,
      rendered_block: renderedBlock,
    },
    { onConflict: "agent_id" },
  );

  if (error) {
    return { error: "Kaydedilemedi. Lütfen tekrar deneyin.", saved: false };
  }

  revalidatePath("/settings/disclosure");
  return { error: null, saved: true };
}
