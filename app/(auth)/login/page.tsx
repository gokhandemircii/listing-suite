import Link from "next/link";

import { signIn } from "../actions";
import { AuthForm } from "../auth-form";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="mb-6 text-xl font-semibold tracking-tight">Sign in</h1>
      <AuthForm action={signIn} submitLabel="Sign in" />
      <p className="mt-6 text-sm text-black/60 dark:text-white/60">
        No account yet?{" "}
        <Link href="/signup" className="underline underline-offset-4">
          Create one
        </Link>
      </p>
    </>
  );
}
