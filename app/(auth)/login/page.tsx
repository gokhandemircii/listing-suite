import Link from "next/link";

import { signIn } from "../actions";
import { AuthForm } from "../auth-form";

export const metadata = { title: "Giriş yap" };

export default function LoginPage() {
  return (
    <>
      <h1 className="mb-6 text-xl font-semibold tracking-tight">Giriş yap</h1>
      <AuthForm action={signIn} submitLabel="Giriş yap" />
      <p className="mt-6 text-sm text-black/60 dark:text-white/60">
        Hesabınız yok mu?{" "}
        <Link href="/signup" className="underline underline-offset-4">
          Hesap oluşturun
        </Link>
      </p>
    </>
  );
}
