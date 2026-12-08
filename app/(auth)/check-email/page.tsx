import Link from "next/link";

export const metadata = { title: "E-postanızı doğrulayın" };

export default function CheckEmailPage() {
  return (
    <>
      <h1 className="mb-3 ui-title">
        E-postanızı doğrulayın
      </h1>
      <p className="text-sm text-ink-muted">
        Size bir doğrulama bağlantısı gönderdik. Hesabınızın kurulumunu
        tamamlamak için bağlantıyı açın. Bu sekmeyi kapatabilirsiniz.
      </p>
      <p className="ui-sub mt-6">
        <Link href="/login" className="ui-link">
          Giriş ekranına dön
        </Link>
      </p>
    </>
  );
}
