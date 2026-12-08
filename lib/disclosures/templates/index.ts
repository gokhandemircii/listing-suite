import { au } from "./au";
import { ca } from "./ca";
import { gb } from "./gb";
import { ie } from "./ie";
import { nz } from "./nz";
import { tr } from "./tr";
import type { DisclosureTemplate } from "./types";
import { us } from "./us";

/**
 * Turkey first, because Turkey is the market (A16.11). The six that follow
 * shipped when the product was English (A16.2) and stay: a template costs
 * nothing to keep, and the schema has never assumed one country.
 *
 * Every country without a template works from day one through the free-text
 * block — nobody waits for one.
 */
const TEMPLATES: readonly DisclosureTemplate[] = [tr, us, gb, ca, au, ie, nz];

export function templateFor(
  countryCode: string,
): DisclosureTemplate | undefined {
  return TEMPLATES.find((template) => template.countryCode === countryCode);
}

export type { DisclosureField, DisclosureTemplate } from "./types";
