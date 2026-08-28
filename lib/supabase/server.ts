// Reads request cookies, so it can only run on the server. Same build-time
// guard as lib/ai/client.ts — keep it as the first import.
import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import type { Database } from "./types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/**
 * Supabase client for Server Components, Server Actions and Route Handlers.
 *
 * Uses the same publishable key as the browser, not a secret one: queries run
 * as the signed-in user and RLS applies. Nothing here bypasses RLS, which is
 * why SUPABASE_SECRET_KEY is deliberately unset (see .env.example).
 */
export async function createClient() {
  if (!url || !publishableKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set. " +
        "Copy .env.example to .env.local and fill them in.",
    );
  }

  const cookieStore = await cookies();

  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot write cookies. Harmless as long as
          // middleware refreshes the session — that arrives with auth in
          // Phase 1. Swallowing it here is the documented Supabase pattern.
        }
      },
    },
  });
}
