"use client";

import { useActionState } from "react";

import type { NamedOption } from "@/lib/geo/display";

import { saveProfile, type ProfileState } from "./actions";

const initialState: ProfileState = { error: null, saved: false };

export type ProfileValues = {
  fullName: string;
  countryCode: string;
  currencyCode: string;
  unitPreference: "metric" | "imperial";
  phone: string;
};

export function ProfileForm({
  countries,
  currencies,
  initial,
}: {
  countries: readonly NamedOption[];
  currencies: readonly NamedOption[];
  initial: ProfileValues;
}) {
  const [state, action, pending] = useActionState(saveProfile, initialState);

  return (
    <form action={action} className="flex max-w-lg flex-col gap-5">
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
          defaultValue={initial.fullName}
          className="ui-field"
        />
        <p className="mt-1.5 text-xs text-ink-faint">
          Broşürde, mülk sayfasında ve ürettiğiniz metinlerde görünür.
        </p>
      </div>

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
          defaultValue={initial.phone}
          className="ui-field"
        />
        <p className="mt-1.5 text-xs text-ink-faint">
          Numaranız değiştiyse burada güncelleyin — çıktılarda bu numara yazıyor.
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
          defaultValue={initial.countryCode}
          className="ui-field"
        >
          {countries.map((country) => (
            <option key={country.code} value={country.code}>
              {country.name}
            </option>
          ))}
        </select>
        <p className="mt-1.5 text-xs text-ink-faint">
          Yeni ilanlar için varsayılanı belirler. Girilmiş ilanları değiştirmez.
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
          defaultValue={initial.currencyCode}
          className="ui-field"
        >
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
            defaultChecked={initial.unitPreference === "metric"}
          />
          Metrik — metrekare (m²)
        </label>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <input
            className="ui-check"
            type="radio"
            name="unitPreference"
            value="imperial"
            defaultChecked={initial.unitPreference === "imperial"}
          />
          Emperyal — square feet (ft²)
        </label>
        <p className="mt-1.5 text-xs text-ink-faint">
          Alanları nasıl girip okuduğunuz. Değiştirmek yalnız gördüğünüz biçimi
          etkiler; hiçbir ilanın kayıtlı ölçüsü değişmez.
        </p>
      </fieldset>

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
        {pending ? "Kaydediliyor…" : "Kaydet"}
      </button>
    </form>
  );
}
