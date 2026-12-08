"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { OUTPUT_SPECS, TEXT_OUTPUT_TYPES, type TextOutputType } from "@/lib/ai/outputs";
import { withSystemLines } from "@/lib/ai/system-lines";

import type { SavedOutput } from "../outputs-queries";

import { translateOutputs, type OutputsState } from "./output-actions";

const EMPTY_OUTPUTS_STATE: OutputsState = {
  failures: [],
  error: null,
  needsDisclosure: false,
  preview: [],
  previewReason: null,
};

const smallButton =
  "rounded-md border border-black/15 px-3 py-1.5 text-xs hover:border-black/40 " +
  "disabled:opacity-40 dark:border-white/20 dark:hover:border-white/50";

/**
 * The English half of the outputs (A16.13).
 *
 * Deliberately a second section rather than a toggle inside the first. The
 * Turkish output is the one the agent writes, edits and publishes; the
 * English is made from it, for a buyer or tenant in Turkey who does not read
 * Turkish. Interleaving them would suggest the two are alternatives and
 * invite editing the one that is a copy.
 *
 * Nothing here is editable for the same reason: an edited English text would
 * no longer be a rendering of the Turkish it was checked against. The way to
 * change it is to change the Turkish and translate again.
 */
export function EnglishOutputs({
  listingId,
  turkish,
  english,
  suffix,
}: {
  listingId: string;
  /** Which types exist in Turkish — the only ones there is anything to translate. */
  turkish: Partial<Record<TextOutputType, SavedOutput>>;
  english: Partial<Record<TextOutputType, SavedOutput>>;
  /** K6 and K7 lines, with the staging notice in English. */
  suffix: string;
}) {
  const [state, action, translating] = useActionState(
    translateOutputs,
    EMPTY_OUTPUTS_STATE,
  );

  const translatable = TEXT_OUTPUT_TYPES.filter((type) => turkish[type]);
  const done = TEXT_OUTPUT_TYPES.filter((type) => english[type]).length;

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">İngilizce çıktılar</h2>
          <p className="mt-1 text-xs text-black/60 dark:text-white/50">
            Türkçe metinden çevrilir, onun söylemediğini söyleyemez. Türkiye’de
            Türkçe okumayan alıcı ve kiracılar için.
          </p>
        </div>

        <form action={action}>
          <input type="hidden" name="listingId" value={listingId} />
          <button
            type="submit"
            disabled={translating || translatable.length === 0}
            className={smallButton}
          >
            {translating
              ? "Çevriliyor…"
              : done > 0
                ? "Hepsini yeniden çevir"
                : "İngilizce de yaz"}
          </button>
        </form>
      </div>

      {translatable.length === 0 && (
        <p className="text-sm text-black/60 dark:text-white/60">
          Önce Türkçe çıktıları üretin; İngilizce onlardan çevrilir.
        </p>
      )}

      {state.error && (
        <div className="flex flex-col gap-2">
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {state.error}
          </p>
          {state.needsDisclosure && (
            <Link
              href="/settings/disclosure"
              className="self-start text-sm underline underline-offset-4"
            >
              Zorunlu bilgi bloğunuzu tanımlayın
            </Link>
          )}
        </div>
      )}

      {state.failures.length > 0 && (
        <div className="rounded-md border border-amber-500/40 bg-amber-500/[0.06] p-3 text-sm">
          <p className="font-medium">Bunlar çevrilemedi:</p>
          <ul className="mt-1 list-disc pl-5">
            {state.failures.map((entry) => (
              <li key={entry.type}>
                {entry.type} — {entry.message}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-black/60 dark:text-white/60">
            Türkçe metinler olduğu gibi duruyor. Bunları tek tek yeniden deneyin.
          </p>
        </div>
      )}

      {translatable.length > 0 && (
        <div className="flex flex-col gap-4">
          {translatable.map((type) => (
            <EnglishCard
              key={type}
              listingId={listingId}
              type={type}
              saved={english[type] ?? null}
              busy={translating}
              suffix={suffix}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function EnglishCard({
  listingId,
  type,
  saved,
  busy,
  suffix,
}: {
  listingId: string;
  type: TextOutputType;
  saved: SavedOutput | null;
  busy: boolean;
  suffix: string;
}) {
  const spec = OUTPUT_SPECS[type];
  const [state, action, translating] = useActionState(
    translateOutputs,
    EMPTY_OUTPUTS_STATE,
  );
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!saved) return;
    try {
      await navigator.clipboard.writeText(
        withSystemLines(saved.content.body, suffix),
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="rounded-md border border-black/10 p-4 dark:border-white/15">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-medium">{spec.label}</h3>
        <span className="text-xs text-black/60 dark:text-white/50">
          {saved ? `Sürüm ${saved.version}` : "Henüz çevrilmedi"}
        </span>
      </div>

      {state.error && (
        <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}

      {saved && (
        <div className="mt-3 flex flex-col gap-3">
          <EnglishBody saved={saved} />

          {suffix !== "" && (
            <div className="rounded-md border border-dashed border-black/15 p-3 dark:border-white/20">
              <p className="text-xs text-black/60 dark:text-white/50">
                Her çıktının altına eklenir, kopyaladığınızda da dahil olur:
              </p>
              <pre className="mt-1 whitespace-pre-wrap text-xs">{suffix}</pre>
            </div>
          )}

          {saved.needsAttention && saved.attentionNote !== null && (
            <p className="rounded-md border border-amber-500/40 bg-amber-500/[0.06] p-3 text-sm">
              {saved.attentionNote}
            </p>
          )}
        </div>
      )}

      <form action={action} className="mt-3 flex flex-wrap items-center gap-2">
        <input type="hidden" name="listingId" value={listingId} />
        <input type="hidden" name="only" value={type} />
        {saved && (
          <button type="button" onClick={copy} className={smallButton}>
            {copied ? "Kopyalandı" : "Kopyala"}
          </button>
        )}
        <button type="submit" disabled={busy || translating} className={smallButton}>
          {translating ? "Çevriliyor…" : saved ? "Yeniden çevir" : "Bunu çevir"}
        </button>
      </form>
    </div>
  );
}

function EnglishBody({ saved }: { saved: SavedOutput }) {
  const { content } = saved;

  const frame =
    "whitespace-pre-wrap rounded-md border border-black/10 bg-black/[0.03] p-3 " +
    "text-sm dark:border-white/15 dark:bg-white/[0.04]";

  if (content.variants) {
    return (
      <ol className="flex flex-col gap-2">
        {content.variants.map((variant, index) => (
          <li key={index} className={frame}>
            {variant}
          </li>
        ))}
      </ol>
    );
  }

  if (content.beats) {
    return (
      <ol className="flex flex-col gap-2">
        {content.beats.map((beat, index) => (
          <li
            key={index}
            className="rounded-md border border-black/10 p-3 text-sm dark:border-white/15"
          >
            <p className="text-xs uppercase tracking-wide text-black/60 dark:text-white/60">
              Shot
            </p>
            <p>{beat.shot}</p>
            <p className="mt-2 text-xs uppercase tracking-wide text-black/60 dark:text-white/60">
              Say
            </p>
            <p>{beat.say}</p>
          </li>
        ))}
      </ol>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {content.subject && (
        <p className="text-sm">
          <span className="text-black/60 dark:text-white/50">Subject: </span>
          {content.subject}
        </p>
      )}
      <pre className={frame}>{content.body}</pre>
    </div>
  );
}
