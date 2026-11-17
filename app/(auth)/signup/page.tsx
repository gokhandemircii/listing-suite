import Link from "next/link";

import { signUp } from "../actions";
import { AuthForm } from "../auth-form";

export const metadata = { title: "Hesap oluştur" };

export default function SignupPage() {
  return (
    <>
      <h1 className="mb-6 text-xl font-semibold tracking-tight">
        Hesabınızı oluşturun
      </h1>
      <p className="mb-6 text-sm text-black/60 dark:text-white/60">
        Listing Suite şu an kapalı betada, bu yüzden bir davet kodu gerekiyor.
      </p>
      <AuthForm
        action={signUp}
        submitLabel="Hesap oluştur"
        withPasswordConfirmation
        withInviteCode
      />
      <p className="mt-6 text-sm text-black/60 dark:text-white/60">
        Kodunuz yok mu?{" "}
        <Link href="/waitlist" className="underline underline-offset-4">
          Bekleme listesine katılın
        </Link>
      </p>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        Zaten hesabınız var mı?{" "}
        <Link href="/login" className="underline underline-offset-4">
          Giriş yapın
        </Link>
      </p>
    </>
  );
}
