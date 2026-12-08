import Link from "next/link";

import { signUp } from "../actions";
import { AuthForm } from "../auth-form";

export const metadata = { title: "Hesap oluştur" };

export default function SignupPage() {
  return (
    <>
      <h1 className="mb-6 ui-title">
        Hesabınızı oluşturun
      </h1>
      <p className="ui-sub mb-6">
        Listing Suite şu an kapalı betada, bu yüzden bir davet kodu gerekiyor.
      </p>
      <AuthForm
        action={signUp}
        submitLabel="Hesap oluştur"
        withPasswordConfirmation
        withInviteCode
      />
      <p className="ui-sub mt-6">
        Kodunuz yok mu?{" "}
        <Link href="/waitlist" className="ui-link">
          Bekleme listesine katılın
        </Link>
      </p>
      <p className="ui-sub mt-2 max-w-prose">
        Zaten hesabınız var mı?{" "}
        <Link href="/login" className="ui-link">
          Giriş yapın
        </Link>
      </p>
    </>
  );
}
