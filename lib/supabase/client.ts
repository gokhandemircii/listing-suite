/**
 * Supabase client for the browser.
 *
 * The URL and publishable key are in the client bundle by design. What keeps
 * the data safe is RLS on every table (section 5), never the secrecy of this
 * key — so treat any table without a policy as public until proven otherwise.
 */

import { createBrowserClient } from "@supabase/ssr";

import type { Database } from "./types";

// Read statically, not through a helper: Next inlines NEXT_PUBLIC_* only when
// it can see the full `process.env.NEXT_PUBLIC_X` expression at build time.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export function createClient() {
  if (!url || !publishableKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set. " +
        "Copy .env.example to .env.local and fill them in.",
    );
  }

  return createBrowserClient<Database>(url, publishableKey);
}
