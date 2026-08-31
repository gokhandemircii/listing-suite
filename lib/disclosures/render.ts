import { templateFor } from "./templates";

export type DisclosureInput =
  | { readonly mode: "template"; readonly countryCode: string; readonly values: Readonly<Record<string, string>> }
  | { readonly mode: "free_text"; readonly text: string };

/**
 * Produces the block printed verbatim under every text output (K7).
 *
 * Normalises whitespace on the way through: the block is concatenated into
 * generated copy and pasted into portals, so stray blank lines and trailing
 * spaces travel into every output the agent ever publishes.
 */
export function renderDisclosure(input: DisclosureInput): string {
  const raw =
    input.mode === "free_text"
      ? input.text
      : (templateFor(input.countryCode)?.compose(input.values) ?? "");

  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter((line, index, all) => line.length > 0 || (index > 0 && all[index - 1]!.length > 0))
    .join("\n")
    .trim();
}

/** Fields the template marks required that came back empty. */
export function missingRequiredFields(
  countryCode: string,
  values: Readonly<Record<string, string>>,
): readonly string[] {
  const template = templateFor(countryCode);
  if (!template) return [];

  return template.fields
    .filter((field) => field.required && (values[field.key]?.trim() ?? "") === "")
    .map((field) => field.label);
}
