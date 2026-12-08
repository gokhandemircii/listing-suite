"use client";

import { useActionState, useState } from "react";

import { renderDisclosure } from "@/lib/disclosures/render";
import type { DisclosureField } from "@/lib/disclosures/templates";

import { saveDisclosure, type DisclosureState } from "./actions";

const initialState: DisclosureState = { error: null, saved: false };

const fieldClass =
  "ui-field";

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
        <fieldset className="ui-panel flex flex-col gap-2.5 p-5 sm:p-6">
          <legend className="ui-section-title float-left mb-4 w-full">
            Nasıl dolduracaksınız
          </legend>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm">
            <input
              className="ui-check"
              type="radio"
              checked={mode === "template"}
              onChange={() => setMode("template")}
            />
            {countryName} formunu kullan
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm">
            <input
              className="ui-check"
              type="radio"
              checked={mode === "free_text"}
              onChange={() => setMode("free_text")}
            />
            Kendim yazayım
          </label>
        </fieldset>
      )}

      {mode === "template" && templateFields ? (
        <div className="ui-panel flex flex-col gap-5 p-5 sm:p-6">
          {templateFields.map((field) => (
            <div key={field.key}>
              <label htmlFor={field.key} className="ui-label">
                {field.label}
                {!field.required && (
                  <span className="ui-optional">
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
                <p className="mt-1.5 text-xs text-ink-faint">
                  {field.hint}
                </p>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="ui-panel p-5 sm:p-6">
          <label htmlFor="freeText" className="ui-label">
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
          <p className="mt-2 text-xs text-ink-faint">
            Pazarınızın yayımlamanızı beklediği her şey — firma adı, yetki belgesi
            veya sicil numaraları, aklınıza gelen diğer bilgiler. Her satıra bir madde.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <span className="ui-hint">Önizleme</span>
        <pre className="ui-readout min-h-24">
          {preview || "Henüz bir şey yok."}
        </pre>
        <p className="text-xs text-ink-faint">
          Her çıktının altına, burada göründüğü hâliyle birebir basılır.
        </p>
      </div>

      {state.error && (
        <p role="alert" className="ui-error">
          {state.error}
        </p>
      )}
      {state.saved && !state.error && (
        <p role="status" className="text-sm text-ink-muted">
          Kaydedildi.
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className={`btn-primary self-start${pending ? " is-busy" : ""}`}
      >
        Kaydet
      </button>
    </form>
  );
}
