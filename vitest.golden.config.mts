import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

/**
 * The golden set (section 9). Real model calls, real money.
 *
 * Separate from vitest.config.mts on purpose. The default run has to stay free
 * and fast enough to sit in front of every commit; this one is deliberate.
 * The live file is named *.live.ts rather than *.test.ts so it cannot be
 * picked up by the default include even by accident.
 */
export default defineConfig({
  resolve: {
    alias: {
      // `server-only` throws on import outside a server build, which is the
      // point of it (K9) — and it means the modules it guards cannot be loaded
      // by a runner at all. Stubbed here only; the app build is untouched.
      "server-only": fileURLToPath(
        new URL("./tests/server-only-stub.ts", import.meta.url),
      ),
      "@": fileURLToPath(new URL("./", import.meta.url)),
    },
  },
  test: {
    include: ["tests/golden/**/*.live.ts"],
    // Next loads .env.local for the app; a bare runner does not (K9).
    setupFiles: ["tests/golden/load-env.ts"],
    environment: "node",
    // One model call at a time keeps the report readable and stays well inside
    // any rate limit. The set is not large enough for the wall clock to matter.
    fileParallelism: false,
    // The false-positive count and the repair rate are printed, not asserted
    // exactly — they are the numbers section 9 asks to watch. The default
    // reporter drops console output when not attached to a terminal, which is
    // how the first full run finished without printing either of them.
    reporters: ["verbose"],
    testTimeout: 180_000,
    hookTimeout: 30_000,
  },
});
