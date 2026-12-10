/**
 * Which commit is actually serving.
 *
 * Deployment happens by pushing to GitHub, and most pushes change nothing
 * public: the last three touched prompts, the repair round and the flyer, all
 * of them behind sign-in. So "I pushed it" and "it is live" could not be told
 * apart from outside, and the only way to check was the hosting dashboard.
 * One request answers it now.
 *
 * A commit hash is not a secret — it names a revision, it grants nothing —
 * and the value is whatever this build was made from, so a deployment that
 * never happened reports the old hash rather than claiming the new one.
 */
export const dynamic = "force-dynamic";

export function GET(): Response {
  return Response.json(
    {
      commit: process.env.VERCEL_GIT_COMMIT_SHA ?? "local",
      branch: process.env.VERCEL_GIT_COMMIT_REF ?? null,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
