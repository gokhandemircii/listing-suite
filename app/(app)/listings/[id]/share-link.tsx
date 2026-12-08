"use client";

import { useState } from "react";

/**
 * The property page's address, ready to paste.
 *
 * The page itself was one click away and its link was not: an agent sending
 * it to a buyer had to open the page, select the address bar and copy from
 * there — on a phone, several fumbles.
 *
 * The origin comes from the browser rather than from a configured site URL,
 * because the link is only useful if it is the one the agent is actually
 * looking at: localhost while testing, the real domain in production, and the
 * preview domain on a preview deployment.
 */
export function ShareLink({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/p/${slug}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="ui-link text-[13px] text-ink-muted"
    >
      {copied ? "Bağlantı kopyalandı" : "Bağlantıyı kopyala"}
    </button>
  );
}
