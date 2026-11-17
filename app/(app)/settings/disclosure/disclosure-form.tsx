"use client";

import { useActionState, useState } from "react";

import { renderDisclosure } from "@/lib/disclosures/render";
import type { DisclosureField } from "@/lib/disclosures/templates";

import { saveDisclosure, type DisclosureState } from "./actions";

const initialState: DisclosureState = { error: null, saved: false };

const fieldClass =
  "w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm " +
  "outline-none focus:border-black/40 dark:border-white/20 dark:focus:border-white/50";

type Props = {
  countryCode: string;
  countryName: string;
  templateFields: readonly DisclosureField[] | null;
  initialValues: Readonly<Record<string, string>>;
  initialFreeText: string;
  initialMode: "template" | "free_text";
};

export function DisclosureForm({
  countryCode,
  countryName,
  templateFields,
  initialValues,
  initialFreeText,
  initialMode,
}: Props) {
  const [state, formAction, pending] = useActionState(
    saveDisclosure,
    initialState,
  );
  const [mode, setMode] = useState<"template" | "free_text">(initialMode);
  const [values, setValues] = useState<Record<string, string>>(() => {
    const seeded: Record<string, string> = {};
    for (const field of templateFields ?? []) {
      seeded[field.key] = initialValues[field.key] ?? field.defaultValue ?? "";
    }
    return seeded;
  });
  const [freeText, setFreeText] = useState(initialFreeText);

  // Rendered with the same function the server uses, so the preview is the
  // block, not an approximation of it.
  const preview =
    mode === "template"
      ? renderDisclosure({ mode: "template", countryCode, values })
      : renderDisclosure({ mode: "free_text", text: freeText });

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <input type="hidden" name="mode" value={mode} />
      <input type="hidden" name="countryCode" value={countryCode} />

      {templateFields && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Nasıl dolduracaksınız</legend>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              checked={mode === "template"}
              onChange={() => setMode("template")}
            />
            {countryName} formunu kullan
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              checked={mode === "free_text"}
              onChange={() => setMode("free_text")}
            />
            Kendim yazayım
          </label>
        </fieldset>
      )}

      {mode === "template" && templateFields ? (
        <div className="flex flex-col gap-4">
          {templateFields.map((field) => (
            <div key={field.key} className="flex flex-col gap-1.5">
              <label htmlFor={field.key} className="text-sm font-medium">
                {field.label}
                {!field.required && (
                  <span className="font-normal text-black/60 dark:text-white/50">
                    {" "}
                    (isteğe bağlı)
                  </span>
                )}
              </label>
              <input
                id={field.key}
                name={`field_${field.key}`}
                type="text"
                maxLength={field.maxLength}
                value={values[field.key] ?? ""}
                onChange={(event) =>
                  setValues((current) => ({
                    ...current,
                    [field.key]: event.target.value,
                  }))
                }
                className={fieldClass}
              />
              {field.hint && (
                <p className="text-xs text-black/60 dark:text-white/50">
                  {field.hint}
                </p>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="freeText" className="text-sm font-medium">
            Zorunlu bilgi bloğunuz
          </label>
          <textarea
            id="freeText"
            name="freeText"
            rows={6}
            maxLength={2000}
            value={freeText}
            onChange={(event) => setFreeText(event.target.value)}
            className={`${fieldClass} font-mono`}
          />
          <p className="text-xs text-black/60 dark:text-white/50">
            Pazarınızın yayımlamanızı beklediği her şey — firma adı, yetki belgesi
            veya sicil numaraları, aklınıza gelen diğer bilgiler. Her satıra bir madde.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Önizleme</span>
        <pre className="min-h-24 whitespace-pre-wrap rounded-md border border-black/10 bg-black/[0.03] p-3 text-sm dark:border-white/15 dark:bg-white/[0.04]">
          {preview || "Henüz bir şey yok."}
        </pre>
        <p className="text-xs text-black/60 dark:text-white/50">
          Her çıktının altına, burada göründüğü hâliyle birebir basılır.
        </p>
      </div>

      {state.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
      {state.saved && !state.error && (
        <p role="status" className="text-sm text-green-700 dark:text-green-400">
          Kaydedildi.
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
      >
        {pending ? "Kaydediliyor…" : "Kaydet"}
      </button>
    </form>
  );
}
