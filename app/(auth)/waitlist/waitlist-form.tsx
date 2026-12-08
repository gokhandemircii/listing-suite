"use client";

import { useActionState } from "react";

import { type NamedOption } from "@/lib/geo/display";

import { joinWaitlist, type WaitlistState } from "./actions";

const initialState: WaitlistState = { error: null, joined: false };

const fieldClass =
  "ui-field";

/** Country names come from the server; see the note in ListingForm. */
export function WaitlistForm({ countries }: { countries: readonly NamedOption[] }) {
  const [state, formAction, pending] = useActionState(joinWaitlist, initialState);

  if (state.joined) {
    return (
      <p role="status" className="text-sm">
        Listeye eklendiniz. Yer açıldığında bu adrese bir davet kodu göndereceğiz.
      </p>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="ui-label">
          E-posta
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className={fieldClass}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="countryCode" className="ui-label">
          Çalıştığınız ülke{" "}
          <span className="ui-optional">
            (isteğe bağlı)
          </span>
        </label>
        <select id="countryCode" name="countryCode" defaultValue="" className={fieldClass}>
          <option value="">Belirtmek istemiyorum</option>
          {countries.map((country) => (
            <option key={country.code} value={country.code}>
              {country.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="note" className="ui-label">
          Bilmemizi istediğiniz bir şey{" "}
          <span className="ui-optional">
            (isteğe bağlı)
          </span>
        </label>
        <textarea
          id="note"
          name="note"
          rows={3}
          maxLength={500}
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
        className="btn-primary btn-sm"
      >
        {pending ? "Ekleniyor…" : "Bekleme listesine katıl"}
      </button>
    </form>
  );
}
