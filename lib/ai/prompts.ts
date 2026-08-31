import "server-only";

import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Reads a prompt from /lib/ai/prompts. Prompts are files, never strings in
 * code (section 4).
 *
 * Held after the first read, and that is not only about disk cost: what this
 * returns becomes the cached prefix of an API call, and prefix caching is a
 * byte-for-byte prefix match. Reading the same file twice would be identical
 * anyway — caching it means a file edited while the server is running cannot
 * silently change the prefix mid-process, which is the failure that shows up
 * as "the cache stopped working" and nothing else.
 *
 * next.config.ts traces this directory into the deployment; without that the
 * build succeeds and every generation fails in production with ENOENT.
 */
const PROMPT_DIRECTORY = join(process.cwd(), "lib", "ai", "prompts");

const cache = new Map<string, string>();

export function loadPrompt(relativePath: string): string {
  const cached = cache.get(relativePath);
  if (cached !== undefined) return cached;

  const text = readFileSync(join(PROMPT_DIRECTORY, relativePath), "utf8");
  cache.set(relativePath, text);
  return text;
}
