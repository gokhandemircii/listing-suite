"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { markExcerpts } from "@/lib/ai/attention";
import {
  OUTPUT_SPECS,
  TEXT_OUTPUT_TYPES,
  characterLimitFor,
  type TextOutputType,
} from "@/lib/ai/outputs";
import { withSystemLines } from "@/lib/ai/system-lines";
import { TONES } from "@/lib/ai/tone";

import type { SavedOutput } from "../outputs-queries";

import {
  TEMPLATE_FALLBACK_NOTICE,
  TEMPLATE_MODE_NOTICE,
} from "@/lib/ai/template-writer";

import {
  acceptOutput,
  editOutput,
  generateOutputs,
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

export function Outputs({
  listingId,
  saved,
  suffix,
  descriptionLimit,
}: {
  listingId: string;
  saved: Partial<Record<TextOutputType, SavedOutput>>;
  /** K6 and K7 lines the system adds under every output. */
  suffix: string;
  /** The agent's own limit for the listing description (section 7.2). */
  descriptionLimit: number;
}) {
  const [state, generateAction, generating] = useActionState(
    generateOutputs,
    EMPTY_OUTPUTS_STATE,
  );

  const done = TEXT_OUTPUT_TYPES.filter((type) => saved[type]).length;

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="ui-section-title">Çıktılar</h2>
          <p className="ui-sub mt-1.5 max-w-prose">
            Yalnızca yukarıdaki bilgilerden yazıldı, başka hiçbir şeyden değil.
            Yayımlamadan önce gözden geçirin.
          </p>
        </div>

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
          <ul className="mt-1 list-disc pl-5">
            {state.failures.map((entry) => (
              <li key={entry.type}>
                {entry.type} — {entry.message}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-ink-muted">
            {state.previewReason === "unreachable"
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
            busy={generating}
            suffix={suffix}
            limit={characterLimitFor(type, descriptionLimit)}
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
  busy,
  suffix,
  limit,
}: {
  listingId: string;
  type: TextOutputType;
  saved: SavedOutput | null;
  busy: boolean;
  suffix: string;
  limit: number;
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
