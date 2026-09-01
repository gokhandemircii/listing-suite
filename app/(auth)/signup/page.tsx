import Link from "next/link";

import { signUp } from "../actions";
import { AuthForm } from "../auth-form";

export const metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <>
      <h1 className="mb-6 text-xl font-semibold tracking-tight">
        Create your account
      </h1>
      <p className="mb-6 text-sm text-black/60 dark:text-white/60">
        Listing Suite is in a closed beta, so you will need an invite code.
      </p>
      <AuthForm
        action={signUp}
        submitLabel="Create account"
        withPasswordConfirmation
        withInviteCode
      />
      <p className="mt-6 text-sm text-black/60 dark:text-white/60">
        No code?{" "}
        <Link href="/waitlist" className="underline underline-offset-4">
          Join the waitlist
        </Link>
      </p>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        Already have an account?{" "}
        <Link href="/login" className="underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </>
  );
}
