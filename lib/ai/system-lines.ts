/**
 * The lines the system adds under every output (K6, K7), and how they join.
 *
 * Kept apart from ./assemble.ts so a client component can use it without
 * pulling the country list and the form vocabulary into the browser bundle.
 * Generation budgets for exactly these lines, the output screen shows them,
 * Copy puts them on the clipboard, and the public page and flyer print them —
 * one definition, so none of those can drift from the others.
 *
 * Pure module.
 */

import {
  VIRTUALLY_STAGED_NOTICE,
  VIRTUALLY_STAGED_NOTICE_EN,
} from "@/lib/photos/sets";

export const SYSTEM_LINE_SEPARATOR = "\n\n";

/** Mirrors the check on assets.language. */
export type OutputLanguage = "tr" | "en";

/**
 * K6: a staging notice when any photograph was virtually staged by a third
 * party. K7: the disclosure block, verbatim. Neither is written by a model.
 */
export function systemLines(input: {
  disclosureBlock: string;
  anyVirtuallyStaged: boolean;
  /**
   * Which language the copy above these lines is in. Only the staging notice
   * follows it; the disclosure block is printed as entered either way (K7).
   */
  language?: OutputLanguage;
}): string {
  const parts: string[] = [];
  if (input.anyVirtuallyStaged) {
    parts.push(
      input.language === "en"
        ? VIRTUALLY_STAGED_NOTICE_EN
        : VIRTUALLY_STAGED_NOTICE,
    );
  }
  const block = input.disclosureBlock.trim();
  if (block !== "") parts.push(block);
  return parts.join(SYSTEM_LINE_SEPARATOR);
}

/** Body and system lines joined the way every output is published. */
export function withSystemLines(body: string, suffix: string): string {
  return suffix === ""
    ? body.trim()
    : [body.trim(), suffix].join(SYSTEM_LINE_SEPARATOR);
}
