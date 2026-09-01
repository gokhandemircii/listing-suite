import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      // `server-only` throws on import outside a server build. That guard is
      // what makes K9 a build error rather than a runtime surprise, and it
      // stays exactly where it matters: `next build` still fails if a client
      // component imports a server module (verified). Stubbing it here only
      // lets the test runner load those modules at all.
      "server-only": fileURLToPath(
        new URL("./tests/server-only-stub.ts", import.meta.url),
      ),
      "@": fileURLToPath(new URL("./", import.meta.url)),
    },
  },
  test: {
    // Unit tests only: no API calls, no database, safe on every commit.
    // The golden set (section 9) spends real money and gets its own command.
    include: ["lib/**/*.test.ts", "app/**/*.test.ts", "tests/**/*.test.ts"],
    environment: "node",
  },
});
