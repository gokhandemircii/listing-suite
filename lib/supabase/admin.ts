import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import type { Database } from "./types";

/**
 * A client that bypasses row level security. One caller, on purpose.
 *
 * The Paddle webhook has no session — Paddle is not a signed-in user — so the
 * subscription row cannot be written under anyone's RLS. It is written with
 * the service role instead, after the request's signature has been verified.
 *
 * Two things keep that narrow. The signature check comes first, so an
 * unverified request never reaches this. And service_role holds only the
 * privileges granted to it: on the standards tables it has no UPDATE, no
 * DELETE and no TRUNCATE at all (K4, migrations 0007 and 0008), so bypassing
 * RLS buys it nothing there.
 *
 * K9: server-only, and the key is never sent to a browser.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secret) {
    throw new Error(
      "SUPABASE_SECRET_KEY and NEXT_PUBLIC_SUPABASE_URL are needed to write a " +
        "subscription. Without them the webhook cannot record what Paddle said.",
    );
  }

  return createSupabaseClient<Database>(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
