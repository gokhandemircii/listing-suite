"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import {
  ACCEPTED_BRAND_UPLOAD_TYPES,
  MAX_BRAND_UPLOAD_BYTES,
  MAX_BRAND_UPLOAD_MB,
  type BrandAssetKind,
} from "@/lib/brand/assets";
import { BRAND_FONTS, normalizeHexColor, type BrandFont } from "@/lib/brand/colors";

import { saveBrandKit, type BrandState } from "./actions";

const initialState: BrandState = { error: null, saved: false };

const fieldClass =
  "w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm " +
  "outline-none focus:border-black/40 dark:border-white/20 dark:focus:border-white/50";

const FONT_CLASS: Readonly<Record<BrandFont, string>> = {
  sans: "font-sans",
  serif: "font-serif",
  mono: "font-mono",
};

const FONT_LABEL: Readonly<Record<BrandFont, string>> = {
  sans: "Sans",
  serif: "Serif",
  mono: "Mono",
};

type Props = {
  agentName: string;
  initialPrimaryColor: string;
  initialSecondaryColor: string;
  initialFont: BrandFont;
  logoUrl: string | null;
  headshotUrl: string | null;
};

export function BrandForm({
  agentName,
  initialPrimaryColor,
  initialSecondaryColor,
  initialFont,
  logoUrl,
  headshotUrl,
}: Props) {
  const [state, formAction, pending] = useActionState(
    saveBrandKit,
    initialState,
  );
  const [primaryColor, setPrimaryColor] = useState(initialPrimaryColor);
  const [secondaryColor, setSecondaryColor] = useState(initialSecondaryColor);
  const [font, setFont] = useState<BrandFont>(initialFont);

  return (
    <form action={formAction} className="flex flex-col gap-8">
      <section className="grid gap-4 sm:grid-cols-2">
        <AssetField
          kind="logo"
          label="Logo"
          hint="Arka planı şeffaf PNG en iyi sonucu verir."
          currentUrl={logoUrl}
        />
        <AssetField
          kind="headshot"
          label="Vesikalık fotoğraf"
          hint="Broşürde ve mülk sayfasında kullanılır."
          currentUrl={headshotUrl}
        />
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <ColorField
          name="primaryColor"
          label="Ana renk"
          value={primaryColor}
          onChange={setPrimaryColor}
        />
        <ColorField
          name="secondaryColor"
          label="İkincil renk"
          value={secondaryColor}
          onChange={setSecondaryColor}
        />
      </section>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Yazı tipi</legend>
        <div className="flex flex-wrap gap-2">
          {BRAND_FONTS.map((option) => (
            <label
              key={option}
              className={`cursor-pointer rounded-md border px-3 py-2 text-sm ${FONT_CLASS[option]} ${
                font === option
                  ? "border-black/60 dark:border-white/60"
                  : "border-black/15 dark:border-white/20"
              }`}
            >
              <input
                type="radio"
                name="fontChoice"
                value={option}
                checked={font === option}
                onChange={() => setFont(option)}
                className="sr-only"
              />
              {FONT_LABEL[option]}
            </label>
          ))}
        </div>
        <p className="text-xs text-black/60 dark:text-white/50">
          Yazı tipi adı değil, aile seçiyorsunuz; böylece aynı seçim hem sayfada
          hem PDF’te çalışır.
        </p>
      </fieldset>

      <Preview
        agentName={agentName}
        primaryColor={normalizeHexColor(primaryColor)}
        secondaryColor={normalizeHexColor(secondaryColor)}
        font={font}
        logoUrl={logoUrl}
      />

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

function AssetField({
  kind,
  label,
  hint,
  currentUrl,
}: {
  kind: BrandAssetKind;
  label: string;
  hint: string;
  currentUrl: string | null;
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // The live URL is mirrored in a ref so the picker can revoke the one it is
  // replacing. Doing this in the change handler rather than an effect keeps
  // one object URL alive at a time without a render pass in between.
  const previewRef = useRef<string | null>(null);

  function pick(file: File | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    const url = file ? URL.createObjectURL(file) : null;
    previewRef.current = url;
    setPreviewUrl(url);
  }

  // Cleanup only; the last URL would otherwise outlive the component.
  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );

  // A saved image keeps showing the file that was picked rather than swapping
  // to the stored copy. They are the same picture — the stored one is resized
  // — and a reload brings the signed URL through anyway.
  const shown = previewUrl ?? currentUrl;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={kind} className="text-sm font-medium">
        {label}
      </label>

      <div className="flex h-28 items-center justify-center rounded-md border border-black/10 bg-black/[0.03] p-2 dark:border-white/15 dark:bg-white/[0.04]">
        {shown ? (
          // Signed URLs are short-lived and change on every render, so the
          // image optimiser would cache a key that is stale before it is used.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={shown}
            alt={`${label} önizlemesi`}
            className="max-h-full max-w-full object-contain"
          />
        ) : (
          <span className="text-xs text-black/60 dark:text-white/60">
            Henüz yok
          </span>
        )}
      </div>

      <input
        id={kind}
        name={kind}
        type="file"
        accept={ACCEPTED_BRAND_UPLOAD_TYPES.join(",")}
        onChange={(event) => pick(event.target.files?.[0] ?? null)}
        className="text-sm file:mr-3 file:rounded-md file:border file:border-black/15 file:bg-transparent file:px-3 file:py-1.5 file:text-sm dark:file:border-white/20 dark:file:text-white"
      />
      <p className="text-xs text-black/60 dark:text-white/50">
        {hint} En fazla {MAX_BRAND_UPLOAD_MB} MB.
      </p>
    </div>
  );
}

function ColorField({
  name,
  label,
  value,
  onChange,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
}) {
  const normalized = normalizeHexColor(value);
  const unreadable = value.trim().length > 0 && normalized === null;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} seçici`}
          value={normalized ?? "#000000"}
          onChange={(event) => onChange(event.target.value)}
          className="h-9 w-12 shrink-0 cursor-pointer rounded-md border border-black/15 bg-transparent dark:border-white/20"
        />
        <input
          id={name}
          name={name}
          type="text"
          inputMode="text"
          maxLength={7}
          placeholder="#1f4ed8"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={fieldClass}
        />
      </div>
      {unreadable && (
        <p className="text-xs text-red-600 dark:text-red-400">
          Onaltılık renk kodu olmalı, örneğin #1f4ed8.
        </p>
      )}
    </div>
  );
}

function Preview({
  agentName,
  primaryColor,
  secondaryColor,
  font,
  logoUrl,
}: {
  agentName: string;
  primaryColor: string | null;
  secondaryColor: string | null;
  font: BrandFont;
  logoUrl: string | null;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">Preview</span>
      <div className="overflow-hidden rounded-md border border-black/10 dark:border-white/15">
        <div
          className="h-2"
          style={{ backgroundColor: primaryColor ?? "transparent" }}
        />
        <div className={`flex items-center gap-3 p-4 ${FONT_CLASS[font]}`}>
          {logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl}
              alt=""
              className="h-8 w-8 shrink-0 object-contain"
            />
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{agentName}</p>
            <p
              className="truncate text-xs"
              style={{ color: secondaryColor ?? undefined }}
            >
              Just listed
            </p>
          </div>
        </div>
      </div>
      <p className="text-xs text-black/60 dark:text-white/50">
        These are the colours and the typeface your flyer and property page use.
      </p>
    </div>
  );
}
