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

const smallButton =
  "rounded-md border border-black/15 px-3 py-1.5 text-xs hover:border-black/40 " +
  "disabled:opacity-40 dark:border-white/20 dark:hover:border-white/50";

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
          <h2 className="text-sm font-semibold">Çıktılar</h2>
          <p className="mt-1 text-xs text-black/60 dark:text-white/50">
            Yalnızca yukarıdaki bilgilerden yazıldı, başka hiçbir şeyden değil.
            Yayımlamadan önce gözden geçirin.
          </p>
        </div>

        <form action={generateAction}>
          <input type="hidden" name="listingId" value={listingId} />
          <button
            type="submit"
            disabled={generating}
            className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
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
          <p className="font-medium">Bunlar üretilemedi:</p>
          <ul className="mt-1 list-disc pl-5">
            {state.failures.map((entry) => (
              <li key={entry.type}>
                {entry.type} — {entry.message}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-black/60 dark:text-white/60">
            {state.previewReason === "unreachable"
              ? "Hiçbiri yazılamadı. Birazdan tekrar deneyin."
              : "Diğerleri yazıldı. Bunları tek tek yeniden deneyin."}
          </p>
        </div>
      )}

      {state.preview.length > 0 && (
        <div className="flex flex-col gap-4 rounded-md border border-black/15 p-4 dark:border-white/20">
          <p className="text-xs text-black/60 dark:text-white/50">
            {state.previewReason === "unreachable"
              ? TEMPLATE_FALLBACK_NOTICE
              : TEMPLATE_MODE_NOTICE}
          </p>
          {state.preview.map((entry) => (
            <div key={entry.type} className="flex flex-col gap-1">
              <h3 className="text-sm font-semibold">{entry.label}</h3>
              <pre className="whitespace-pre-wrap font-sans text-sm text-black/80 dark:text-white/80">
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
    <div className="rounded-md border border-black/10 p-4 dark:border-white/15">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-medium">{spec.label}</h3>
        <span className="text-xs text-black/60 dark:text-white/50">
          {saved ? `Sürüm ${saved.version}` : "Henüz yazılmadı"}
        </span>
      </div>
      <p className="mt-1 text-xs text-black/60 dark:text-white/50">{spec.hint}</p>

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
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {regenerateState.error}
          </p>
          {regenerateState.needsDisclosure && (
            <Link
              href="/settings/disclosure"
              className="self-start text-sm underline underline-offset-4"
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
            <div className="rounded-md border border-dashed border-black/15 p-3 dark:border-white/20">
              <p className="text-xs text-black/60 dark:text-white/50">
                Her çıktının altına eklenir, kopyaladığınızda da dahil olur:
              </p>
              <pre className="mt-1 whitespace-pre-wrap text-xs">{suffix}</pre>
            </div>
          )}

          {marked && (
            <div className="flex flex-col gap-2 rounded-md border border-amber-500/40 bg-amber-500/[0.06] p-3">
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
                  <span className="text-xs text-black/60 dark:text-white/60">
                    İlan bilgileri bu sayfanın üst kısmında.
                  </span>
                )}
              </div>
            </div>
          )}

          {editState.error && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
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
            <form action={regenerateAction}>
              <input type="hidden" name="listingId" value={listingId} />
              <input type="hidden" name="only" value={type} />
              <button
                type="submit"
                disabled={busy || regenerating}
                className={smallButton}
              >
                {regenerating ? "Yazılıyor…" : "Yeniden yaz"}
              </button>
            </form>
            <span className="text-xs text-black/60 dark:text-white/50">
              Yayımlanan hâliyle {limit} karakterin {published} tanesi
            </span>
            {over > 0 && (
              <span role="status" className="text-xs text-amber-700 dark:text-amber-400">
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
            className="w-full rounded-md border border-black/15 bg-transparent p-3 text-sm outline-none focus:border-black/40 dark:border-white/20 dark:focus:border-white/50"
          />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={savingEdit}
              className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
            >
              {savingEdit ? "Kaydediliyor…" : "Kaydet"}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="text-sm underline underline-offset-4"
            >
              Vazgeç
            </button>
            <span className="text-xs text-black/60 dark:text-white/50">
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
            className="rounded bg-amber-200/70 px-0.5 dark:bg-amber-400/30 dark:text-white"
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

  const frame =
    "whitespace-pre-wrap rounded-md border border-black/10 bg-black/[0.03] p-3 " +
    "text-sm dark:border-white/15 dark:bg-white/[0.04]";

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
            className="rounded-md border border-black/10 p-3 text-sm dark:border-white/15"
          >
            <p className="text-xs uppercase tracking-wide text-black/60 dark:text-white/60">
              Shot
            </p>
            <p>{beat.shot}</p>
            <p className="mt-2 text-xs uppercase tracking-wide text-black/60 dark:text-white/60">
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
          <span className="text-black/60 dark:text-white/50">Subject: </span>
          {text(content.subject)}
        </p>
      )}
      <pre className={frame}>{text(content.body)}</pre>
    </div>
  );
}
