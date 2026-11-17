"use client";

import { useActionState } from "react";

import type { Country } from "@/lib/geo/countries";
import type { Currency } from "@/lib/money/currencies";

import { completeOnboarding, type OnboardingState } from "./actions";

const initialState: OnboardingState = { error: null };

const fieldClass =
  "w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm " +
  "outline-none focus:border-black/40 dark:border-white/20 dark:focus:border-white/50";

type Props = {
  countries: readonly Country[];
  currencies: readonly Currency[];
};

export function OnboardingForm({ countries, currencies }: Props) {
  const [state, formAction, pending] = useActionState(
    completeOnboarding,
    initialState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="fullName" className="text-sm font-medium">
          Adınız soyadınız
        </label>
        <input
          id="fullName"
          name="fullName"
          type="text"
          autoComplete="name"
          required
          maxLength={120}
          className={fieldClass}
        />
        <p className="text-xs text-black/60 dark:text-white/50">
          Müşterilerinize verdiğiniz belgelerde görünür.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="countryCode" className="text-sm font-medium">
          Çalıştığınız ülke
        </label>
        <select
          id="countryCode"
          name="countryCode"
          required
          defaultValue=""
          className={fieldClass}
        >
          <option value="" disabled>
            Ülke seçin
          </option>
          {countries.map((country) => (
            <option key={country.code} value={country.code}>
              {country.name}
            </option>
          ))}
        </select>
        <p className="text-xs text-black/60 dark:text-white/50">
          Yeni ilanlar için varsayılanı belirler. Dilediğiniz ülkede ilan girebilirsiniz.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="currencyCode" className="text-sm font-medium">
          Para birimi
        </label>
        <select
          id="currencyCode"
          name="currencyCode"
          required
          defaultValue=""
          className={fieldClass}
        >
          <option value="" disabled>
            Para birimi seçin
          </option>
          {currencies.map((currency) => (
            <option key={currency.code} value={currency.code}>
              {currency.name} ({currency.code})
            </option>
          ))}
        </select>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Ölçü birimi</legend>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="unitPreference"
            value="metric"
            defaultChecked
          />
          Metrik — metrekare (m²)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="radio" name="unitPreference" value="imperial" />
          Emperyal — square feet (ft²)
        </label>
        <p className="text-xs text-black/60 dark:text-white/50">
          Alanları nasıl girip okuduğunuz. Sonradan değiştirmek yalnız gördüğünüz
          biçimi etkiler, hiçbir ilanı değiştirmez.
        </p>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="phone" className="text-sm font-medium">
          Telefon <span className="font-normal text-black/60 dark:text-white/50">(isteğe bağlı)</span>
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          placeholder="+905321234567"
          className={fieldClass}
        />
      </div>

      {state.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-foreground px-3 py-2 text-sm font-medium text-background disabled:opacity-50"
      >
        {pending ? "Kaydediliyor…" : "Devam et"}
      </button>
    </form>
  );
}
