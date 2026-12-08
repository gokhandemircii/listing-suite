"use client";

import { useActionState } from "react";

import type { Country } from "@/lib/geo/countries";
import type { Currency } from "@/lib/money/currencies";

import { completeOnboarding, type OnboardingState } from "./actions";

const initialState: OnboardingState = { error: null };

const fieldClass =
  "ui-field";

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
      <div>
        <label htmlFor="fullName" className="ui-label">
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
        <p className="mt-1.5 text-xs text-ink-faint">
          Müşterilerinize verdiğiniz belgelerde görünür.
        </p>
      </div>

      <div>
        <label htmlFor="countryCode" className="ui-label">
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
        <p className="mt-1.5 text-xs text-ink-faint">
          Yeni ilanlar için varsayılanı belirler. Dilediğiniz ülkede ilan girebilirsiniz.
        </p>
      </div>

      <div>
        <label htmlFor="currencyCode" className="ui-label">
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

      <fieldset className="flex flex-col gap-2.5">
        <legend className="ui-section-title mb-2">Ölçü birimi</legend>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <input
            className="ui-check"
            type="radio"
            name="unitPreference"
            value="metric"
            defaultChecked
          />
          Metrik — metrekare (m²)
        </label>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <input
            className="ui-check"
            type="radio"
            name="unitPreference"
            value="imperial"
          />
          Emperyal — square feet (ft²)
        </label>
        <p className="mt-1.5 text-xs text-ink-faint">
          Alanları nasıl girip okuduğunuz. Sonradan değiştirmek yalnız gördüğünüz
          biçimi etkiler, hiçbir ilanı değiştirmez.
        </p>
      </fieldset>

      <div>
        <label htmlFor="phone" className="ui-label">
          Telefon <span className="ui-optional">(isteğe bağlı)</span>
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
        <p role="alert" className="ui-error">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className={`btn-primary mt-1 w-full${pending ? " is-busy" : ""}`}
      >
        Devam et
      </button>
    </form>
  );
}
