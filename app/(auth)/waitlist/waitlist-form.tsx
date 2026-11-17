"use client";

import { useActionState } from "react";

import { type NamedOption } from "@/lib/geo/display";

import { joinWaitlist, type WaitlistState } from "./actions";

const initialState: WaitlistState = { error: null, joined: false };

const fieldClass =
  "w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm " +
  "outline-none focus:border-black/40 dark:border-white/20 dark:focus:border-white/50";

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
        <label htmlFor="email" className="text-sm font-medium">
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
        <label htmlFor="countryCode" className="text-sm font-medium">
          Çalıştığınız ülke{" "}
          <span className="font-normal text-black/60 dark:text-white/50">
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
        <label htmlFor="note" className="text-sm font-medium">
          Bilmemizi istediğiniz bir şey{" "}
          <span className="font-normal text-black/60 dark:text-white/50">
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
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-foreground px-3 py-2 text-sm font-medium text-background disabled:opacity-50"
      >
        {pending ? "Ekleniyor…" : "Bekleme listesine katıl"}
      </button>
    </form>
  );
}
