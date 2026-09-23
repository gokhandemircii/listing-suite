"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

/** Section 8: every Server Action validates its input. */
const credentials = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

export type AuthFormState = { error: string | null };

async function siteOrigin(): Promise<string> {
  const origin = (await headers()).get("origin");
  return origin ?? process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001";
}

export async function signUp(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = credentials.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check your details." };
  }

  // Catching this here rather than after the confirmation email saves the user
  // from a dead end they cannot back out of.
  if (formData.get("password") !== formData.get("confirmPassword")) {
    return { error: "Both passwords must match." };
  }

  const supabase = await createClient();

  // The beta is closed (section 11, phase 4). Checked before the account is
  // created, so nobody gets a confirmation email for an account they cannot
  // finish making.
  const inviteCode = String(formData.get("inviteCode") ?? "").trim();
  const { data: codeIsValid } = await supabase.rpc("invite_code_is_valid", {
    p_code: inviteCode,
  });

  if (codeIsValid !== true) {
    return {
      error:
        "That invite code is not one we recognise. Listing Suite is in a closed beta — join the waitlist and we will send you one.",
    };
  }

  // The code rides along in the account's metadata and is spent by the
  // database when the profile is created (migration 0018). The check above is
  // for a helpful message; the trigger is the gate, because signup itself is
  // a public endpoint this action does not stand in front of.
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${await siteOrigin()}/auth/confirm`,
      data: { invite_code: inviteCode },
    },
  });

  if (error) return { error: error.message };

  redirect("/check-email");
}

export async function signIn(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = credentials.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check your details." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    // Supabase deliberately returns the same message for a wrong password and
    // an unknown address; do not try to be more helpful than that, it would
    // turn the form into an account-existence oracle.
    return { error: error.message };
  }

  revalidatePath("/", "layout");
  redirect("/listings");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
