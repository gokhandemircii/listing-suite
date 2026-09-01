"use client";

import { useActionState } from "react";

import { COUNTRIES } from "@/lib/geo/countries";

import { joinWaitlist, type WaitlistState } from "./actions";

const initialState: WaitlistState = { error: null, joined: false };

const fieldClass =
  "w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm " +
  "outline-none focus:border-black/40 dark:border-white/20 dark:focus:border-white/50";

export function WaitlistForm() {
  const [state, formAction, pending] = useActionState(joinWaitlist, initialState);

  if (state.joined) {
    return (
      <p role="status" className="text-sm">
        You are on the list. We will send an invite code to that address when
        there is room.
      </p>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="text-sm font-medium">
          Email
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
          Where you work{" "}
          <span className="font-normal text-black/50 dark:text-white/50">
            (optional)
          </span>
        </label>
        <select id="countryCode" name="countryCode" defaultValue="" className={fieldClass}>
          <option value="">Rather not say</option>
          {COUNTRIES.map((country) => (
            <option key={country.code} value={country.code}>
              {country.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="note" className="text-sm font-medium">
          Anything you want us to know{" "}
          <span className="font-normal text-black/50 dark:text-white/50">
            (optional)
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
        {pending ? "Adding you…" : "Join the waitlist"}
      </button>
    </form>
  );
}
