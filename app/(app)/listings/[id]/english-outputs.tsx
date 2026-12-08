"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { bundleFileName, buildOutputBundle } from "@/lib/ai/bundle";
import { OUTPUT_SPECS, TEXT_OUTPUT_TYPES, type TextOutputType } from "@/lib/ai/outputs";
import { outputIsStale } from "@/lib/ai/staleness";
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

const smallButton = "btn btn-sm";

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
  slug,
  turkish,
  english,
  suffix,
  factsUpdatedAt,
}: {
  listingId: string;
  /** Only to name a downloaded file after the listing it belongs to. */
  slug: string;
  /** Which types exist in Turkish — the only ones there is anything to translate. */
  turkish: Partial<Record<TextOutputType, SavedOutput>>;
  english: Partial<Record<TextOutputType, SavedOutput>>;
  /** K6 and K7 lines, with the staging notice in English. */
  suffix: string;
  /** When the listing's own figures last changed (migration 0029). */
  factsUpdatedAt: string | null;
}) {
  const [state, action, translating] = useActionState(
    translateOutputs,
    EMPTY_OUTPUTS_STATE,
  );

  const translatable = TEXT_OUTPUT_TYPES.filter((type) => turkish[type]);
  const done = TEXT_OUTPUT_TYPES.filter((type) => english[type]).length;

  /* The same bundle the Turkish section offers. An agent sending the English
     set to a buyer is sending all of it, not one card at a time. */
  const bundle = () =>
    buildOutputBundle(
      TEXT_OUTPUT_TYPES.filter((type) => english[type]).map((type) => ({
        label: OUTPUT_SPECS[type].label,
        body: english[type]!.content.body,
      })),
      suffix,
    );

  const [copiedAll, setCopiedAll] = useState(false);

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(bundle());
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      setCopiedAll(false);
    }
  }

  function downloadAll() {
    const blob = new Blob(["﻿" + bundle()], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = bundleFileName(slug, "en");
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="ui-section-title">İngilizce çıktılar</h2>
          <p className="ui-sub mt-1.5 max-w-prose">
            Türkçe metinden çevrilir, onun söylemediğini söyleyemez. Türkiye’de
            Türkçe okumayan alıcı ve kiracılar için.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {done > 0 && (
            <>
              <button type="button" onClick={copyAll} className={smallButton}>
                {copiedAll ? "Kopyalandı" : "Hepsini kopyala"}
              </button>
              <button type="button" onClick={downloadAll} className={smallButton}>
                Dosya olarak indir
              </button>
            </>
          )}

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
      </div>

      {translatable.length === 0 && (
        <p className="text-sm text-ink-muted">
          Önce Türkçe çıktıları üretin; İngilizce onlardan çevrilir.
        </p>
      )}

      {state.error && (
        <div className="flex flex-col gap-2">
          <p role="alert" className="ui-error">
            {state.error}
          </p>
          {state.needsDisclosure && (
            <Link
              href="/settings/disclosure"
              className="ui-link self-start text-sm"
            >
              Zorunlu bilgi bloğunuzu tanımlayın
            </Link>
          )}
        </div>
      )}

      {state.failures.length > 0 && (
        <div className="ui-notice">
          <p className="font-medium">Bunlar çevrilemedi:</p>
          <ul className="mt-1 list-disc pl-5">
            {state.failures.map((entry) => (
              <li key={entry.type}>
                {entry.type} — {entry.message}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-ink-muted">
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
              sourceWrittenAt={turkish[type]?.createdAt ?? null}
              factsUpdatedAt={factsUpdatedAt}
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
  sourceWrittenAt,
  factsUpdatedAt,
}: {
  listingId: string;
  type: TextOutputType;
  saved: SavedOutput | null;
  busy: boolean;
  suffix: string;
  /** When the Turkish version this was translated from was stored. */
  sourceWrittenAt: string | null;
  factsUpdatedAt: string | null;
}) {
  const spec = OUTPUT_SPECS[type];
  const [state, action, translating] = useActionState(
    translateOutputs,
    EMPTY_OUTPUTS_STATE,
  );
  const [copied, setCopied] = useState(false);

  /* Two ways an English text falls behind, and they have different remedies.
     The source moving on is fixed here, by translating again. The listing's
     figures moving on is not: section 7.2.1 forbids editing the English, so
     the Turkish has to be rewritten first and translated after. */
  const sourceMovedOn =
    saved !== null &&
    sourceWrittenAt !== null &&
    outputIsStale(saved.createdAt, sourceWrittenAt);
  const factsMovedOn =
    saved !== null && !sourceMovedOn && outputIsStale(saved.createdAt, factsUpdatedAt);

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
    <div className="ui-panel">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-medium">{spec.label}</h3>
        <span className="text-xs text-ink-faint">
          {saved ? `Sürüm ${saved.version}` : "Henüz çevrilmedi"}
        </span>
      </div>

      {state.error && (
        <p role="alert" className="mt-3 ui-error">
          {state.error}
        </p>
      )}

      {saved && (
        <div className="mt-3 flex flex-col gap-3">
          {sourceMovedOn && (
            <p className="ui-notice text-sm">
              Türkçe metin bu çeviriden sonra değişti. Aşağıdaki “Yeniden
              çevir” güncel hâlinden çevirir.
            </p>
          )}

          {factsMovedOn && (
            <p className="ui-notice text-sm">
              İlan bilgileri bu çeviriden sonra değişti. Önce Türkçe metni
              yeniden yazdırın, sonra çevirin.
            </p>
          )}

          <EnglishBody saved={saved} />

          {suffix !== "" && (
            <div className="rounded-lg border border-dashed border-line bg-ground/60 p-3">
              <p className="text-xs text-ink-faint">
                Her çıktının altına eklenir, kopyaladığınızda da dahil olur:
              </p>
              <pre className="mt-1 whitespace-pre-wrap text-xs">{suffix}</pre>
            </div>
          )}

          {saved.needsAttention && saved.attentionNote !== null && (
            <p className="ui-notice">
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

  const frame = "ui-readout";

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
            className="rounded-lg border border-line p-3 text-sm"
          >
            <p className="text-[11px] font-medium tracking-[0.12em] text-ink-faint uppercase">
              Shot
            </p>
            <p>{beat.shot}</p>
            <p className="mt-2.5 text-[11px] font-medium tracking-[0.12em] text-ink-faint uppercase">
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
          <span className="text-ink-faint">Subject: </span>
          {content.subject}
        </p>
      )}
      <pre className={frame}>{content.body}</pre>
    </div>
  );
}
