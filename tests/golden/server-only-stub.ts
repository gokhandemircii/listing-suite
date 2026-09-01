/**
 * Stands in for the `server-only` package while the golden set runs.
 *
 * That package throws on import outside a server component build, which is
 * exactly what it is for (K9) — but it means the modules it guards cannot be
 * imported by a test runner at all. Aliasing it here is scoped to
 * vitest.golden.config.mts and does not touch the app build, where the guard
 * still fires.
 */
export {};
