import Link from "next/link";

export const metadata = { title: "Not found" };

/**
 * One message for every missing page, including a property page that was
 * never published or has been deleted. It deliberately does not say which:
 * a draft listing and a slug that never existed look the same from outside.
 */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col justify-center p-6">
      <h1 className="text-xl font-semibold tracking-tight">This page is not here</h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        The address may be mistyped, or the page may have been taken down.
      </p>
      <Link href="/" className="mt-6 self-start text-sm underline underline-offset-4">
        Go to Listing Suite
      </Link>
    </main>
  );
}
