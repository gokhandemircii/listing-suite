import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Nothing a client component can reach may import `server-only`.
 *
 * K9 is enforced at build time by the `server-only` package (A16.7): a client
 * component that pulls it in fails the build. That guard works. What it does
 * not do is fail `npm run check` — typecheck and vitest both load modules
 * directly, so neither notices, and the first sign is a 500 in the browser.
 *
 * That is exactly how it went. `lib/ai/model-mode.ts` is server-only because
 * it reads the environment, and the template-mode notice — interface text a
 * client component renders — was exported from the same file. The listing
 * detail page returned 500, and the feature built so the product has
 * something to show without a key took down the page it was built for.
 *
 * So the invariant is checked here, statically, over the real import graph:
 * every "use client" file, everything it imports, transitively.
 */

const ROOT = resolve(import.meta.dirname, "..");
const EXTENSIONS = [".ts", ".tsx", ".js", ".jsx"];

/** Only this project's own modules; a package import is not ours to walk. */
function resolveImport(from: string, specifier: string): string | null {
  const base = specifier.startsWith("@/")
    ? join(ROOT, specifier.slice(2))
    : specifier.startsWith(".")
      ? resolve(dirname(from), specifier)
      : null;
  if (base === null) return null;

  for (const candidate of [
    base,
    ...EXTENSIONS.map((extension) => `${base}${extension}`),
    ...EXTENSIONS.map((extension) => join(base, `index${extension}`)),
  ]) {
    if (existsSync(candidate) && !candidate.endsWith(".d.ts")) {
      try {
        if (readFileSync(candidate).length >= 0) return candidate;
      } catch {
        // A directory matched the bare path; keep looking at the extensions.
      }
    }
  }
  return null;
}

/**
 * `import type` is erased at compile time, so a client component may name a
 * type from a server-only module without pulling a byte of it into the
 * bundle. Skipping those is not a loophole — including them reports the
 * listing page for a `SavedOutput` type that never exists at runtime.
 */
const IMPORT = /(?:^|\n)\s*((?:import|export)(?:\s+type)?)[\s\S]*?from\s*["']([^"']+)["']/g;
const BARE_IMPORT = /(?:^|\n)\s*import\s*["']([^"']+)["']/g;

function importsOf(file: string): { specifiers: string[]; serverOnly: boolean } {
  const source = readFileSync(file, "utf8");
  const specifiers: string[] = [];
  let serverOnly = false;

  for (const match of source.matchAll(IMPORT)) {
    if (/\stype$/.test(match[1] ?? "")) continue;
    if (match[2]) specifiers.push(match[2]);
  }
  for (const match of source.matchAll(BARE_IMPORT)) {
    if (match[1] === "server-only") serverOnly = true;
    else if (match[1]) specifiers.push(match[1]);
  }

  return { specifiers, serverOnly };
}

function sourceFiles(): string[] {
  const files: string[] = [];

  const walk = (directory: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.tsx?$/.test(entry.name) && !entry.name.endsWith(".d.ts")) {
        files.push(path);
      }
    }
  };

  for (const top of ["app", "lib", "components"]) {
    const directory = join(ROOT, top);
    if (existsSync(directory)) walk(directory);
  }
  return files;
}

/** The first statement in the file, past any leading comment or blank line. */
function hasDirective(file: string, directive: "use client" | "use server"): boolean {
  const head = readFileSync(file, "utf8")
    .slice(0, 600)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .trimStart();
  return head.startsWith(`"${directive}"`) || head.startsWith(`'${directive}'`);
}

/**
 * A "use server" file is a boundary, not a dependency. Next compiles it into
 * a call across the wire, so what it imports never reaches the browser — the
 * brand form importing an action that imports the Supabase server client is
 * correct, and the walk has to stop there or it reports half the app.
 */
function isBoundary(file: string): boolean {
  return hasDirective(file, "use server");
}

function isClientFile(file: string): boolean {
  return hasDirective(file, "use client");
}

describe("the server boundary (K9)", () => {
  it("keeps server-only out of everything a client component can reach", () => {
    const files = sourceFiles();
    const clientFiles = files.filter(isClientFile);

    // If this ever hits zero the test has stopped testing anything.
    expect(clientFiles.length).toBeGreaterThan(0);

    const violations: string[] = [];

    for (const entry of clientFiles) {
      const seen = new Set<string>();
      const trail = new Map<string, string[]>([[entry, [entry]]]);
      const queue = [entry];

      while (queue.length > 0) {
        const file = queue.shift();
        if (file === undefined || seen.has(file)) continue;
        seen.add(file);

        const { specifiers, serverOnly } = importsOf(file);
        const path = trail.get(file) ?? [file];

        if (serverOnly && file !== entry) {
          violations.push(
            path.map((step) => step.slice(ROOT.length + 1).replace(/\\/g, "/")).join(" → "),
          );
          continue;
        }

        for (const specifier of specifiers) {
          const next = resolveImport(file, specifier);
          if (next === null || seen.has(next) || isBoundary(next)) continue;
          if (!trail.has(next)) trail.set(next, [...path, next]);
          queue.push(next);
        }
      }
    }

    expect(
      violations,
      `a client component reaches a server-only module:\n  ${violations.join("\n  ")}`,
    ).toEqual([]);
  });
});
