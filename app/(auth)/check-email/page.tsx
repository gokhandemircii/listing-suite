import Link from "next/link";

export const metadata = { title: "E-postanızı doğrulayın" };

export default function CheckEmailPage() {
  return (
    <>
      <h1 className="mb-3 text-xl font-semibold tracking-tight">
        E-postanızı doğrulayın
      </h1>
      <p className="text-sm text-black/60 dark:text-white/60">
        Size bir doğrulama bağlantısı gönderdik. Hesabınızın kurulumunu
        tamamlamak için bağlantıyı açın. Bu sekmeyi kapatabilirsiniz.
      </p>
      <p className="mt-6 text-sm text-black/60 dark:text-white/60">
        <Link href="/login" className="underline underline-offset-4">
          Giriş ekranına dön
        </Link>
      </p>
    </>
  );
}
