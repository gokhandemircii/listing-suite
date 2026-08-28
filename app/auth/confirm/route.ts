import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

/**
 * Turns a confirmation link into a session.
 *
 * Two shapes arrive here depending on the email template:
 *
 *   token_hash — what the template SHOULD send:
 *     {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email
 *     Works when the email is opened on a different device than signup.
 *
 *   code — the default template's PKCE redirect.
 *     Only works in the browser that started signup, because the verifier
 *     lives in that browser's cookie. Someone signing up on a laptop and
 *     opening the email on their phone lands on an error.
 *
 * Both are handled so auth works before anyone touches the dashboard, but
 * token_hash is the one to configure.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");

  const destination = request.nextUrl.clone();
  destination.search = "";

  const supabase = await createClient();

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      destination.pathname = "/listings";
      return NextResponse.redirect(destination);
    }
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      destination.pathname = "/listings";
      return NextResponse.redirect(destination);
    }
  }

  // Never echo the token back in the redirect.
  destination.pathname = "/login";
  destination.searchParams.set("error", "confirmation_failed");
  return NextResponse.redirect(destination);
}
