/**
 * Every written output of a listing as one block of text.
 *
 * The cards copy one output at a time, which is right when the agent is
 * pasting into a portal and wrong at the end of the job: the WhatsApp message
 * goes to a phone, the e-mail into a mail client, the captions into two
 * different apps, and copying eight times means eight trips back to this
 * page.
 *
 * Pure, and deliberately dull. Every body carries the lines the system adds
 * underneath it (K6, K7) exactly as a single Copy would — a bundle that
 * dropped the disclosure block would be the one text an agent pastes without
 * it.
 */

import { withSystemLines } from "./system-lines";

export type BundleEntry = {
  label: string;
  body: string;
};

/** A rule, not decoration: it is what makes the sections findable in a paste. */
const DIVIDER = "─".repeat(48);

export function buildOutputBundle(
  entries: readonly BundleEntry[],
  suffix: string,
): string {
  return entries
    .map(
      (entry) =>
        `${entry.label}\n${DIVIDER}\n${withSystemLines(entry.body, suffix)}`,
    )
    .join("\n\n\n");
}

/**
 * A file name an agent can find in their downloads folder a week later.
 *
 * Built from the slug rather than the address: the address carries a comma, a
 * slash and whatever the agent typed, and Windows refuses several of those
 * characters outright.
 */
export function bundleFileName(slug: string, language: "tr" | "en"): string {
  const safe = slug.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 60) || "ilan";
  return language === "en" ? `${safe}-texts-en.txt` : `${safe}-metinler.txt`;
}
