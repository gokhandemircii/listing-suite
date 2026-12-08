import { z } from "zod";

import { COUNTRY_CODES } from "@/lib/geo/countries";
import { CURRENCY_CODES } from "@/lib/money/currencies";

/**
 * The agent's own details: what onboarding collects and settings changes.
 *
 * One schema for both. It used to live only in the onboarding action, which
 * was fine while nothing else wrote these columns — and nothing else could,
 * which was the problem: an agent who changed their telephone number had no
 * way to say so, and that number is printed on every flyer.
 *
 * Codes are checked against the generated lists rather than against a shape.
 * The database enforces `^[A-Z]{2}$`, which would happily accept "XX", and an
 * unrecognised country falls silently through to the free-text disclosure
 * block (K7) instead of the template the agent expected.
 */
export const agentProfileSchema = z.object({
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

export type AgentProfileInput = z.infer<typeof agentProfileSchema>;

/** Reads one submitted form. The field names are the schema's keys. */
export function readAgentProfile(formData: FormData) {
  return agentProfileSchema.safeParse({
    fullName: formData.get("fullName"),
    countryCode: formData.get("countryCode"),
    currencyCode: formData.get("currencyCode"),
    unitPreference: formData.get("unitPreference"),
    phone: formData.get("phone") ?? "",
  });
}

/** The columns, from the parsed form. Shared so the two writers cannot drift. */
export function agentProfileColumns(input: AgentProfileInput) {
  return {
    full_name: input.fullName,
    country_code: input.countryCode,
    currency_code: input.currencyCode,
    unit_preference: input.unitPreference,
    phone: input.phone,
  };
}
