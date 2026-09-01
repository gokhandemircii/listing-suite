import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Puts .env.local into process.env before the golden set runs.
 *
 * Next loads that file for the app; a bare test runner does not, and Vite only
 * exposes VITE_-prefixed variables to import.meta.env. Without this, the run
 * would tell you to set a key you had already set (K9 keeps the key out of the
 * repo, so .env.local is where it lives).
 *
 * Deliberately small: no dependency, no interpolation, no export syntax. It
 * reads one file that this project writes and nothing else.
 */
const ENV_PATH = join(process.cwd(), ".env.local");

if (existsSync(ENV_PATH)) {
  for (const line of readFileSync(ENV_PATH, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) continue;

    const separator = trimmed.indexOf("=");
    if (separator <= 0) continue;

    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();

    // Strip a single layer of matching quotes, which .env files often carry.
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }

    // A variable already in the environment wins, so a one-off override on the
    // command line behaves the way anyone would expect.
    if (process.env[key] === undefined && value !== "") {
      process.env[key] = value;
    }
  }
}
