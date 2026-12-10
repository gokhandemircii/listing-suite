"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { markExcerpts } from "@/lib/ai/attention";
import { bundleFileName, buildOutputBundle } from "@/lib/ai/bundle";
import { groupFailures, isPermanentFailure } from "@/lib/ai/failures";
import {
  OUTPUT_SPECS,
  TEXT_OUTPUT_TYPES,
  characterLimitFor,
  type TextOutputType,
} from "@/lib/ai/outputs";
import { OUTPUTS_PER_FULL_SET } from "@/lib/ai/quota";
import { outputIsStale, staleCount } from "@/lib/ai/staleness";
import { withSystemLines } from "@/lib/ai/system-lines";
import { TONES } from "@/lib/ai/tone";
import {
  MAX_DESCRIPTION_LIMIT,
  MIN_DESCRIPTION_LIMIT,
  profileForLimit,
} from "@/lib/listings/portals";
import { formatDateTimeTr } from "@/lib/text/dates";

import type { OutputVersion, SavedOutput } from "../outputs-queries";

import {
  TEMPLATE_FALLBACK_NOTICE,
  TEMPLATE_MODE_NOTICE,
} from "@/lib/ai/template-writer";

import {
  acceptOutput,
  editOutput,
  generateOutputs,
  setDescriptionLimit,
  type OutputsState,
} from "./output-actions";

const EMPTY_OUTPUTS_STATE: OutputsState = {
  failures: [],
  error: null,
  needsDisclosure: false,
  preview: [],
  previewReason: null,
};

const smallButton = "btn btn-sm";

/** How a stored version came to be. The column is free text in the schema. */
const SOURCE_LABELS: Readonly<Record<string, string>> = {
  generated: "yazıldı",
  repaired: "yazıldı",
  edited: "elle düzenlendi",
};

export function Outputs({
  listingId,
  slug,
  saved,
  history,
  suffix,
  descriptionLimit,
  listingLimit,
  quotaLeft,
  factsUpdatedAt,
}: {
  listingId: string;
  /** Only to name a downloaded file after the listing it belongs to. */
  slug: string;
  saved: Partial<Record<TextOutputType, SavedOutput>>;
  /** Superseded versions, newest first. Section 5 keeps every one of them. */
  history: Partial<Record<TextOutputType, OutputVersion[]>>;
  /** K6 and K7 lines the system adds under every output. */
  suffix: string;
  /** What the description is written to: this listing's figure, or the account's. */
  descriptionLimit: number;
  /** Null when the listing follows the account rather than carrying its own. */
  listingLimit: number | null;
  /** A16.9. Null when the count could not be read — then nothing is claimed. */
  quotaLeft: number | null;
  /** When the listing's own figures last changed (migration 0029). A text
   * stored before that moment can be quoting a price nobody charges. */
  factsUpdatedAt: string | null;
}) {
  const [state, generateAction, generating] = useActionState(
    generateOutputs,
    EMPTY_OUTPUTS_STATE,
  );

  const done = TEXT_OUTPUT_TYPES.filter((type) => saved[type]).length;

  /* Everything written, in the order the cards are in. Built here so Copy
     and Download cannot drift apart. */
  const bundle = () =>
    buildOutputBundle(
      TEXT_OUTPUT_TYPES.filter((type) => saved[type]).map((type) => ({
        label: OUTPUT_SPECS[type].label,
        body: saved[type]!.content.body,
      })),
      suffix,
    );

  const [copiedAll, setCopiedAll] = useState(false);

  const stale = staleCount(
    TEXT_OUTPUT_TYPES.filter((type) => saved[type]).map((type) => saved[type]!),
    factsUpdatedAt,
  );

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
    /* A byte-order mark, because the file is full of Turkish and older
       Windows tools still read a plain .txt as the system codepage, which
       turns "Kadıköy" into "KadÄ±kÃ¶y" in the one artefact the agent keeps. */
    const blob = new Blob(["﻿" + bundle()], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = bundleFileName(slug, "tr");
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="ui-section-title">Çıktılar</h2>
          <p className="ui-sub mt-1.5 max-w-prose">
            Yalnızca yukarıdaki bilgilerden yazıldı, başka hiçbir şeyden değil.
            Yayımlamadan önce gözden geçirin.
          </p>
          <DescriptionLimit
            listingId={listingId}
            effective={descriptionLimit}
            own={listingLimit}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {done > 0 && (
            <>
              <button
                type="button"
                onClick={copyAll}
                className={smallButton}
              >
                {copiedAll ? "Kopyalandı" : "Hepsini kopyala"}
              </button>
              <button
                type="button"
                onClick={downloadAll}
                className={smallButton}
              >
                Dosya olarak indir
              </button>
            </>
          )}

          <form action={generateAction}>
            <input type="hidden" name="listingId" value={listingId} />
            <button
              type="submit"
              disabled={generating}
              className="btn-primary"
            >
              {generating
                ? "Yazılıyor…"
                : done > 0
                  ? "Hepsini yeniden yaz"
                  : "Tüm çıktıları üret"}
            </button>
          </form>
        </div>
      </div>

      {/* A16.9 is enforced before a single model call and used to be invisible
          until it refused, in the middle of a working afternoon. Said only
          when it is close enough to matter: a counter that reads "80 left"
          every day is noise the agent learns to skip. */}
      {quotaLeft !== null && quotaLeft < 2 * OUTPUTS_PER_FULL_SET && (
        <p className="ui-notice tnum text-sm">
          {quotaLeft === 0
            ? "Bugünlük yazma hakkınız doldu. Önümüzdeki 24 saat içinde kademeli olarak açılır."
            : `Önümüzdeki 24 saat içinde ${quotaLeft} çıktı daha yazdırabilirsiniz.`}
        </p>
      )}

      {/* A stored text does not change when the listing does, and it goes on
          looking finished. Counted rather than listed: the cards say which. */}
      {stale > 0 && (
        <p className="ui-notice text-sm">
          {stale === 1
            ? "Bir metin, ilan bilgileri en son değişmeden önce yazıldı. İçindeki sayılar güncel olmayabilir."
            : `${stale} metin, ilan bilgileri en son değişmeden önce yazıldı. İçindeki sayılar güncel olmayabilir.`}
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
          <p className="font-medium">Bunlar üretilemedi:</p>
          <ul className="mt-1 flex flex-col gap-2">
            {groupFailures(state.failures).map((entry) => (
              <li key={entry.message}>
                <span className="block">{entry.message}</span>
                <span className="block text-xs text-ink-muted">
                  {entry.types.join(" · ")}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-ink-muted">
            {state.failures.every((entry) => isPermanentFailure(entry.message))
              ? "Bu sebep kendiliğinden geçmez; tekrar denemek yeni metin yazdırmaz."
              : state.previewReason === "unreachable"
                ? "Hiçbiri yazılamadı. Birazdan tekrar deneyin."
                : "Diğerleri yazıldı. Bunları tek tek yeniden deneyin."}
          </p>
        </div>
      )}

      {state.preview.length > 0 && (
        <div className="ui-panel flex flex-col gap-4">
          <p className="text-xs text-ink-faint">
            {state.previewReason === "unreachable"
              ? TEMPLATE_FALLBACK_NOTICE
              : TEMPLATE_MODE_NOTICE}
          </p>
          {state.preview.map((entry) => (
            <div key={entry.type} className="flex flex-col gap-1">
              <h3 className="ui-section-title">{entry.label}</h3>
              <pre className="ui-readout">
                {entry.body}
              </pre>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-4">
        {TEXT_OUTPUT_TYPES.map((type) => (
          <OutputCard
            key={type}
            listingId={listingId}
            type={type}
            saved={saved[type] ?? null}
            history={history[type] ?? []}
            busy={generating}
            suffix={suffix}
            limit={characterLimitFor(type, descriptionLimit)}
            stale={
              saved[type] !== undefined &&
              outputIsStale(saved[type]!.createdAt, factsUpdatedAt)
            }
          />
        ))}
      </div>
    </section>
  );
}

function OutputCard({
  listingId,
  type,
  saved,
  history,
  busy,
  suffix,
  limit,
  stale,
}: {
  listingId: string;
  type: TextOutputType;
  saved: SavedOutput | null;
  history: readonly OutputVersion[];
  busy: boolean;
  suffix: string;
  limit: number;
  /** Written before the listing's current figures. */
  stale: boolean;
}) {
  const spec = OUTPUT_SPECS[type];
  const [editing, setEditing] = useState(false);
  // Close the editor once a save lands, so the new version — and any line it
  // needs looked at — is what the agent sees next. Left open, the flag only
  // appeared after a reload, and an agent could publish without seeing it.
  const [editState, editAction, savingEdit] = useActionState(
    async (previous: Awaited<ReturnType<typeof editOutput>>, formData: FormData) => {
      const result = await editOutput(previous, formData);
      if (!result.error) setEditing(false);
      return result;
    },
    EMPTY_OUTPUTS_STATE,
  );
  // The state used to be dropped here — `const [, regenerateAction, ...]` —
  // so when this button refused to run, it refused in silence: the action
  // returned "define your disclosure block first" and a link to the page that
  // fixes it, and the card threw both away. The button spun, stopped, and said
  // nothing. The page-level button showed the same error correctly, which is
  // why this went unnoticed.
  const [regenerateState, regenerateAction, regenerating] = useActionState(
    generateOutputs,
    EMPTY_OUTPUTS_STATE,
  );
  const [copied, setCopied] = useState(false);

  const marked =
    saved !== null && saved.needsAttention && saved.attentionNote !== null;

  // The body was written to fit with the system lines as they were then. A
  // staged photo or a longer disclosure added since can push it over, and a
  // portal cuts or refuses what is over — so say so rather than let it paste.
  const published = saved ? withSystemLines(saved.content.body, suffix).length : 0;
  const over = published - limit;

  async function copy() {
    if (!saved) return;
    try {
      // What the agent pastes is what gets published, so it carries the lines
      // the system adds (K6, K7) — not the body alone.
      await navigator.clipboard.writeText(withSystemLines(saved.content.body, suffix));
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
          {saved ? `Sürüm ${saved.version}` : "Henüz yazılmadı"}
        </span>
      </div>
      <p className="ui-sub mt-1.5 max-w-prose">{spec.hint}</p>

      {!saved && (
        <form action={regenerateAction} className="mt-3">
          <input type="hidden" name="listingId" value={listingId} />
          <input type="hidden" name="only" value={type} />
          <button type="submit" disabled={busy || regenerating} className={smallButton}>
            {regenerating ? "Yazılıyor…" : "Bunu yaz"}
          </button>
        </form>
      )}

      {regenerateState.error && (
        <div className="mt-3 flex flex-col gap-2">
          <p role="alert" className="ui-error">
            {regenerateState.error}
          </p>
          {regenerateState.needsDisclosure && (
            <Link
              href="/settings/disclosure"
              className="ui-link self-start text-sm"
            >
              Zorunlu bilgi bloğunuzu tanımlayın
            </Link>
          )}
        </div>
      )}

      {saved && !editing && (
        <div className="mt-3 flex flex-col gap-3">
          {stale && (
            <p className="ui-notice text-sm">
              İlan bilgileri bu metin yazıldıktan sonra değişti. Aşağıdaki
              “Yeniden yaz” güncel bilgilerle yazar.
            </p>
          )}

          <OutputBody saved={saved} marked={marked} />

          {suffix !== "" && (
            <div className="rounded-lg border border-dashed border-line bg-ground/60 p-3">
              <p className="text-xs text-ink-faint">
                Her çıktının altına eklenir, kopyaladığınızda da dahil olur:
              </p>
              <pre className="mt-1 whitespace-pre-wrap text-xs">{suffix}</pre>
            </div>
          )}

          {marked && (
            <div className="ui-notice flex flex-col gap-2">
              <p className="text-sm">{saved.attentionNote}</p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className={smallButton}
                >
                  Bunu düzenle
                </button>
                <form action={acceptOutput}>
                  <input type="hidden" name="listingId" value={listingId} />
                  <input type="hidden" name="type" value={type} />
                  <button type="submit" className={smallButton}>
                    Böyle doğru
                  </button>
                </form>
                {saved.attentionPointsAtListing && (
                  <span className="text-xs text-ink-muted">
                    İlan bilgileri bu sayfanın üst kısmında.
                  </span>
                )}
              </div>
            </div>
          )}

          {editState.error && (
            <p role="alert" className="ui-error">
              {editState.error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={copy} className={smallButton}>
              {copied ? "Kopyalandı" : "Kopyala"}
            </button>
            {!marked && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className={smallButton}
              >
                Düzenle
              </button>
            )}
            {/* The register rides with the request rather than being stored:
                it is how this one version was asked for, not a setting. The
                standard and the K2 check run on the result either way. */}
            <form action={regenerateAction} className="flex items-center gap-2">
              <input type="hidden" name="listingId" value={listingId} />
              <input type="hidden" name="only" value={type} />
              <label className="sr-only" htmlFor={`tone-${type}`}>
                Üslup
              </label>
              <select
                id={`tone-${type}`}
                name="tone"
                defaultValue="default"
                className="ui-field h-8 w-auto py-0 pr-8 pl-3 text-xs"
              >
                {TONES.map((tone) => (
                  <option key={tone.slug} value={tone.slug}>
                    {tone.label}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={busy || regenerating}
                className={smallButton}
              >
                {regenerating ? "Yazılıyor…" : "Yeniden yaz"}
              </button>
            </form>
            <span className="text-xs text-ink-faint">
              Yayımlanan hâliyle {limit} karakterin {published} tanesi
            </span>
            {over > 0 && (
              <span role="status" className="text-xs text-accent">
                Yukarıdaki satırlarla birlikte sınırı {over} karakter aşıyor. Sığması için yeniden yazdırın.
              </span>
            )}
          </div>

          {history.length > 0 && (
            <OutputHistory
              listingId={listingId}
              type={type}
              history={history}
              restoreAction={editAction}
              restoring={savingEdit}
            />
          )}
        </div>
      )}

      {saved && editing && (
        <form action={editAction} className="mt-3 flex flex-col gap-3">
          <input type="hidden" name="listingId" value={listingId} />
          <input type="hidden" name="type" value={type} />
          <textarea
            name="body"
            rows={10}
            defaultValue={saved.content.body}
            maxLength={8000}
            className="ui-field"
          />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={savingEdit}
              className="btn-primary"
            >
              {savingEdit ? "Kaydediliyor…" : "Kaydet"}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="text-sm ui-link"
            >
              Vazgeç
            </button>
            <span className="text-xs text-ink-faint">
              Kaydetmek önceki sürümü silmez.
            </span>
          </div>
        </form>
      )}
    </div>
  );
}

function OutputBody({
  saved,
  marked,
}: {
  saved: SavedOutput;
  marked: boolean;
}) {
  const { content } = saved;

  const text = (value: string) =>
    marked ? (
      markExcerpts(value, saved.attentionExcerpts).map((segment, index) =>
        segment.flagged ? (
          <mark
            key={index}
            className="ui-mark"
          >
            {segment.text}
          </mark>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )
    ) : (
      <>{value}</>
    );

  const frame = "ui-readout";

  if (content.variants) {
    return (
      <ol className="flex flex-col gap-2">
        {content.variants.map((variant, index) => (
          <li key={index} className={frame}>
            {text(variant)}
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
            <p>{text(beat.say)}</p>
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
          {text(content.subject)}
        </p>
      )}
      <pre className={frame}>{text(content.body)}</pre>
    </div>
  );
}

/**
 * Versions that have been superseded.
 *
 * `assets` has kept every one of them since the beginning (section 5) and
 * nothing read them, so "Kaydetmek önceki sürümü silmez" was true and
 * useless: an agent who regenerated and preferred what they had before could
 * not get it back.
 *
 * Closed by default. The current version is the answer; the history is for
 * the moment the answer got worse.
 */
function OutputHistory({
  listingId,
  type,
  history,
  restoreAction,
  restoring,
}: {
  listingId: string;
  type: TextOutputType;
  history: readonly OutputVersion[];
  restoreAction: (formData: FormData) => void;
  restoring: boolean;
}) {
  return (
    <details className="rounded-lg border border-line bg-ground/60">
      <summary className="cursor-pointer list-none px-3 py-2 text-xs text-ink-faint [&::-webkit-details-marker]:hidden">
        Önceki sürümler ({history.length})
      </summary>

      <div className="flex flex-col gap-3 border-t border-line p-3">
        {history.map((entry) => (
          <div key={entry.version} className="flex flex-col gap-1.5">
            <p className="tnum text-xs text-ink-faint">
              Sürüm {entry.version} · {formatDateTimeTr(entry.createdAt)} ·{" "}
              {SOURCE_LABELS[entry.source] ?? entry.source}
            </p>
            <pre className="ui-readout text-xs">{entry.body}</pre>
            {/* Restoring is not an undo: it saves this text as a new version,
                which runs the standard review and the K2 check over it again
                (K11). Said plainly, because it costs a generation. */}
            <form action={restoreAction} className="flex items-center gap-2">
              <input type="hidden" name="listingId" value={listingId} />
              <input type="hidden" name="type" value={type} />
              <input type="hidden" name="body" value={entry.body} />
              <button
                type="submit"
                disabled={restoring}
                className="btn btn-sm"
              >
                {restoring ? "Kaydediliyor…" : "Bu metne dön"}
              </button>
              <span className="text-xs text-ink-faint">
                Yeni sürüm olarak kaydedilir, bu sürüm yerinde kalır.
              </span>
            </form>
          </div>
        ))}
      </div>
    </details>
  );
}

/**
 * This listing's description length (section 7.2).
 *
 * The spec has said since the first migration that the account default "can
 * be overridden per listing on the generation screen", and no screen could.
 * A Hepsiemlak listing with 2000 characters to spend and a short one meant
 * for anywhere were both written to whichever single number the account held.
 *
 * Empty clears it, and clearing is not the same as typing the account's
 * current figure: a listing that follows the account must keep following it
 * when the portal profile changes.
 */
function DescriptionLimit({
  listingId,
  effective,
  own,
}: {
  listingId: string;
  effective: number;
  own: number | null;
}) {
  const [state, action, saving] = useActionState(
    setDescriptionLimit,
    EMPTY_OUTPUTS_STATE,
  );
  const profile = profileForLimit(effective);

  return (
    <div className="mt-3">
      <form action={action} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="listingId" value={listingId} />
        <label
          htmlFor="descriptionLimit"
          className="text-xs text-ink-faint"
        >
          İlan metni uzunluğu
        </label>
        <input
          id="descriptionLimit"
          name="descriptionLimit"
          type="text"
          inputMode="numeric"
          defaultValue={own === null ? "" : String(own)}
          placeholder={String(effective)}
          aria-describedby="descriptionLimitHint"
          className="ui-field tnum h-8 w-20 py-0 text-xs"
        />
        <button type="submit" disabled={saving} className={smallButton}>
          {saving ? "Kaydediliyor…" : "Kaydet"}
        </button>
      </form>

      <p id="descriptionLimitHint" className="mt-1.5 text-xs text-ink-faint">
        {own === null
          ? `Boş: hesabınızdaki ${effective} karakter geçerli${
              profile ? ` (${profile.label})` : ""
            }. Bu ilana ayrı bir uzunluk vermek isterseniz yazın.`
          : `Bu ilan ${own} karaktere yazılıyor. Hesabınızdaki uzunluğa dönmek için kutuyu boşaltın.`}{" "}
        {MIN_DESCRIPTION_LIMIT}–{MAX_DESCRIPTION_LIMIT} arası.
      </p>

      {state.error && (
        <p role="alert" className="ui-error mt-1.5">
          {state.error}
        </p>
      )}
    </div>
  );
}
