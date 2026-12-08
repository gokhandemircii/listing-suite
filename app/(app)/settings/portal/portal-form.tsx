"use client";

import { useActionState, useState } from "react";

import {
  MAX_DESCRIPTION_LIMIT,
  MIN_DESCRIPTION_LIMIT,
  PORTAL_PROFILES,
  profileForLimit,
} from "@/lib/listings/portals";

import { savePortalSettings, type PortalSettingsState } from "./actions";

const initialState: PortalSettingsState = { error: null, saved: false };

type Props = { initialLimit: number };

export function PortalForm({ initialLimit }: Props) {
  const [state, formAction, pending] = useActionState(
    savePortalSettings,
    initialState,
  );

  // The number is the stored value; the chosen preset is only how it was
  // reached. A limit that matches no preset shows as a typed one, which is
  // exactly what it is.
  const [limit, setLimit] = useState(String(initialLimit));
  const matched = profileForLimit(Number(limit));

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <div className="ui-panel flex flex-col gap-4 p-5 sm:p-6">
        <p className="ui-section-title">Hangi portala yazıyorsunuz</p>

        <ul className="flex flex-col gap-2">
          {PORTAL_PROFILES.map((profile) => {
            const chosen = matched?.slug === profile.slug;
            return (
              <li key={profile.slug}>
                <button
                  type="button"
                  onClick={() => setLimit(String(profile.descriptionLimit))}
                  aria-pressed={chosen}
                  className={`flex w-full items-baseline justify-between gap-4 rounded-[var(--radius-sm)] border px-4 py-3 text-left transition-colors duration-150 ${
                    chosen
                      ? "border-accent-line bg-accent-soft"
                      : "border-line hover:border-line-strong"
                  }`}
                >
                  <span className="flex flex-col gap-0.5">
                    <span className="text-[15px]">{profile.label}</span>
                    <span className="text-[13px] text-ink-faint">
                      {profile.hint}
                    </span>
                  </span>
                  <span
                    className={`tnum shrink-0 text-[13px] ${
                      chosen ? "text-accent" : "text-ink-muted"
                    }`}
                  >
                    {profile.descriptionLimit} karakter
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <label className="ui-label" htmlFor="descriptionLimit">
          Ya da kendi sınırınız
        </label>
        <input
          id="descriptionLimit"
          name="descriptionLimit"
          type="text"
          inputMode="numeric"
          value={limit}
          onChange={(event) => setLimit(event.target.value)}
          className="ui-field sm:w-48"
        />
        <p className="ui-hint">
          {MIN_DESCRIPTION_LIMIT} ile {MAX_DESCRIPTION_LIMIT} arası. Sınır,
          zorunlu bilgi bloğunuz da dahil yayımlanan alanın tamamını sayar;
          metin ona göre kısa yazılır, sonradan kırpılmaz.
        </p>
      </div>

      {state.error && <p className="ui-error">{state.error}</p>}
      {state.saved && !state.error && (
        <p className="ui-hint">Kaydedildi. Bundan sonra üretilen metinler bu
        uzunluğa yazılır.</p>
      )}

      <div>
        <button
          type="submit"
          disabled={pending}
          className={`btn btn-primary ${pending ? "is-busy" : ""}`}
        >
          {pending ? "Kaydediliyor…" : "Kaydet"}
        </button>
      </div>
    </form>
  );
}
