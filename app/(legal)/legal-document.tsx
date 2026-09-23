import Link from "next/link";

import type { LegalDocument } from "@/lib/legal/content";

/**
 * One layout for both documents. They are read rarely and carefully, so the
 * page does nothing but set them in a comfortable measure.
 */
export function LegalDocumentPage({ document }: { document: LegalDocument }) {
  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-12">
      <Link
        href="/"
        className="text-sm text-black/60 underline underline-offset-4 dark:text-white/50"
      >
        Listing Suite
      </Link>

      <h1 className="mt-8 text-2xl font-semibold tracking-tight">
        {document.title}
      </h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        {document.summary}
      </p>

      <div className="mt-10 flex flex-col gap-8">
        {document.sections.map((section) => (
          <section key={section.heading} className="flex flex-col gap-3">
            <h2 className="text-base font-semibold">{section.heading}</h2>
            {section.paragraphs.map((paragraph, index) => (
              <p key={index} className="text-[15px] leading-relaxed">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>

      <footer className="mt-12 flex gap-4 border-t border-black/10 pt-6 text-sm dark:border-white/15">
        <Link href="/terms" className="underline underline-offset-4">
          Terms
        </Link>
        <Link href="/privacy" className="underline underline-offset-4">
          Privacy
        </Link>
      </footer>
    </main>
  );
}
