/**
 * Stands in for the `server-only` package while tests run.
 *
 * That package throws on import outside a server build, which is the point of
 * it (K9) — and it means the modules it guards cannot be imported by a test
 * runner at all. The guard that enforces K9 is `next build`, which still fails
 * when a client component imports a server module; this alias does not touch
 * it.
 */
export {};
