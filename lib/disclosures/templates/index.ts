import { au } from "./au";
import { ca } from "./ca";
import { gb } from "./gb";
import { ie } from "./ie";
import { nz } from "./nz";
import type { DisclosureTemplate } from "./types";
import { us } from "./us";

/**
 * Templates ship for the English-speaking markets first, because the product
 * itself is English-only (A16.2). Every other country works from day one
 * through the free-text block — nobody waits for a template.
 */
const TEMPLATES: readonly DisclosureTemplate[] = [us, gb, ca, au, ie, nz];

export function templateFor(
  countryCode: string,
): DisclosureTemplate | undefined {
  return TEMPLATES.find((template) => template.countryCode === countryCode);
}

export type { DisclosureField, DisclosureTemplate } from "./types";
