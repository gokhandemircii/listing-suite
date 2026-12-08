import Link from "next/link";

import { signIn } from "../actions";
import { AuthForm } from "../auth-form";

export const metadata = { title: "Giriş yap" };

export default function LoginPage() {
  return (
    <>
      <h1 className="mb-6 ui-title">Giriş yap</h1>
      <AuthForm action={signIn} submitLabel="Giriş yap" />
      <p className="ui-sub mt-6">
        Hesabınız yok mu?{" "}
        <Link href="/signup" className="ui-link">
          Hesap oluşturun
        </Link>
      </p>
    </>
  );
}
