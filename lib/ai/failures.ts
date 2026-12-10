/**
 * Grouping for the failure list on the listing screen.
 *
 * Pure on purpose: when the account runs out of credit or the API has an
 * outage, every output fails for the same reason, and the screen printed that
 * one sentence once per output. Eight identical lines read as eight separate
 * problems and bury the sentence that actually says what happened.
 */

export type OutputFailure = { type: string; message: string };

export type GroupedFailure = { message: string; types: string[] };

/**
 * One entry per distinct message, in the order the messages first appeared.
 */
export function groupFailures(failures: readonly OutputFailure[]): GroupedFailure[] {
  const grouped: GroupedFailure[] = [];
  const byMessage = new Map<string, GroupedFailure>();

  for (const failure of failures) {
    const existing = byMessage.get(failure.message);
    if (existing) {
      existing.types.push(failure.type);
      continue;
    }
    const entry: GroupedFailure = { message: failure.message, types: [failure.type] };
    byMessage.set(failure.message, entry);
    grouped.push(entry);
  }

  return grouped;
}

/**
 * True when nothing here is worth retrying, so the screen does not advise it.
 *
 * Read from the message rather than a flag because that is what crosses the
 * server-action boundary; the wording is fixed in lib/ai/client.ts.
 */
export function isPermanentFailure(message: string): boolean {
  return message.includes("tekrar denemek sonucu değiştirmez");
}
