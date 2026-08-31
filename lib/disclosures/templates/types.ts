/**
 * A disclosure template is a FORM, not a statement of law (K7, K3).
 *
 * Every line of the printed block comes from a field the agent filled in. Where
 * a market has conventional wording — "Equal Housing Opportunity" in the US —
 * it arrives as an editable default, never as a line hardcoded into the render.
 * The agent publishes this under their own name and licence, so the words have
 * to be theirs.
 */
export type DisclosureField = {
  readonly key: string;
  readonly label: string;
  readonly hint?: string;
  readonly required: boolean;
  readonly defaultValue?: string;
  readonly maxLength: number;
};

export type DisclosureTemplate = {
  readonly countryCode: string;
  readonly fields: readonly DisclosureField[];
  /** Turns filled fields into the block printed under every output. */
  readonly compose: (values: Readonly<Record<string, string>>) => string;
};

/** Joins the parts that have content, so an empty optional field leaves no gap. */
export function lines(...parts: readonly (string | null | undefined)[]): string {
  return parts
    .map((part) => part?.trim() ?? "")
    .filter((part) => part.length > 0)
    .join("\n");
}

/** Prefixes a value only when it has one, e.g. "License #" + number. */
export function labelled(prefix: string, value: string | undefined): string {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? `${prefix}${trimmed}` : "";
}
