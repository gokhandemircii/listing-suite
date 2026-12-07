import "server-only";

/**
 * Whether there is a model to call, and what the product does when there is
 * not.
 *
 * Without a key the generation chain cannot run at all: the writer, the
 * standard review and the claim extractor are all model passes. Until now
 * that meant the button returned an error and the agent saw nothing, which
 * is the worst of the available answers — the product looks broken rather
 * than unconfigured.
 *
 * In template mode the listing is written up by /lib/ai/template-writer.ts
 * instead, and the result is shown as a preview. It is NOT written to
 * `assets`, and that restraint is the whole design:
 *
 *   - K11 says an output row cannot exist without the review that passed it.
 *     A template text has been through no review. Storing one with a
 *     fabricated review row would not be a workaround, it would be a lie in
 *     an append-only record.
 *   - The agent is told, in the interface, that this is not the product's
 *     output. A preview nobody mistakes for the real thing is honest; a
 *     stored row that looks identical to a reviewed one is not.
 *
 * The same writer is the baseline the model is measured against, so this is
 * not a throwaway path: it has to stay good enough to lose to fairly.
 */
export type ModelMode = "live" | "template";

export function modelMode(): ModelMode {
  const key = process.env.ANTHROPIC_API_KEY;
  return key !== undefined && key.trim() !== "" ? "live" : "template";
}

/*
 * The notice the agent reads lives in ./template-writer.ts, not here. This
 * module is server-only because modelMode() reads the environment (K9), and a
 * client component needs the notice to render it — importing it from here
 * pulled `server-only` into the browser bundle and took the whole listing
 * page down with a 500. The guard was right; the split was wrong.
 */
