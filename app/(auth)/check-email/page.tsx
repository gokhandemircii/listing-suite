import Link from "next/link";

export const metadata = { title: "Confirm your email" };

export default function CheckEmailPage() {
  return (
    <>
      <h1 className="mb-3 text-xl font-semibold tracking-tight">
        Confirm your email
      </h1>
      <p className="text-sm text-black/60 dark:text-white/60">
        We sent you a confirmation link. Open it to finish setting up your
        account. You can close this tab.
      </p>
      <p className="mt-6 text-sm text-black/60 dark:text-white/60">
        <Link href="/login" className="underline underline-offset-4">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
