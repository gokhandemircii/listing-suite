"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { authErrorMessage } from "@/lib/auth/messages";
import { createClient } from "@/lib/supabase/server";

/** Section 8: every Server Action validates its input. */
const credentials = z.object({
  email: z.email("Geçerli bir e-posta adresi girin."),
  password: z.string().min(8, "Şifre en az 8 karakter olmalı."),
});

const CHECK_YOUR_DETAILS = "Girdiğiniz bilgileri kontrol edin.";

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
    return { error: parsed.error.issues[0]?.message ?? CHECK_YOUR_DETAILS };
  }

  // Catching this here rather than after the confirmation email saves the user
  // from a dead end they cannot back out of.
  if (formData.get("password") !== formData.get("confirmPassword")) {
    return { error: "İki şifre birbiriyle aynı olmalı." };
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
        "Bu davet kodunu tanımıyoruz. Listing Suite kapalı betada — bekleme listesine katılın, size bir kod gönderelim.",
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

  if (error) return { error: authErrorMessage(error) };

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
    return { error: parsed.error.issues[0]?.message ?? CHECK_YOUR_DETAILS };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    // Supabase deliberately returns the same message for a wrong password and
    // an unknown address; do not try to be more helpful than that, it would
    // turn the form into an account-existence oracle.
    return { error: authErrorMessage(error) };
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
