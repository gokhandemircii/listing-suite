import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import type { Database } from "./types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/**
 * Refreshes the auth session on every request and writes the rotated cookies
 * onto the response. Without this, Server Components read an expired token and
 * users get logged out at random.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  // Missing config is a setup problem, not a request problem — let the page
  // render and fail with its own clear message rather than 500 every route.
  if (!url || !publishableKey) return supabaseResponse;

  const supabase = createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        supabaseResponse = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          supabaseResponse.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers)) {
          supabaseResponse.headers.set(key, value);
        }
      },
    },
  });

  // Do not put anything between createServerClient and getClaims(). Supabase
  // documents this explicitly: code in between makes users log out at random,
  // and it is miserable to debug after the fact.
  await supabase.auth.getClaims();

  return supabaseResponse;
}
