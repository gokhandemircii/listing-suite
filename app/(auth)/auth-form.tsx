"use client";

import { useActionState } from "react";

import type { AuthFormState } from "./actions";

type Props = {
  action: (
    state: AuthFormState,
    formData: FormData,
  ) => Promise<AuthFormState>;
  submitLabel: string;
  /** Signup only — a typo here is unrecoverable once the email is sent. */
  withPasswordConfirmation?: boolean;
  /** Signup only, while the beta is closed. */
  withInviteCode?: boolean;
};

const initialState: AuthFormState = { error: null };

const fieldClass =
  "w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm " +
  "outline-none focus:border-black/40 dark:border-white/20 dark:focus:border-white/50";

export function AuthForm({
  action,
  submitLabel,
  withPasswordConfirmation = false,
  withInviteCode = false,
}: Props) {
  const [state, formAction, pending] = useActionState(action, initialState);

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
        <label htmlFor="password" className="text-sm font-medium">
          Şifre
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete={withPasswordConfirmation ? "new-password" : "current-password"}
          required
          minLength={8}
          className={fieldClass}
        />
      </div>

      {withPasswordConfirmation && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="confirmPassword" className="text-sm font-medium">
            Şifreyi tekrar girin
          </label>
          <input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            className={fieldClass}
          />
        </div>
      )}

      {withInviteCode && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="inviteCode" className="text-sm font-medium">
            Davet kodu
          </label>
          <input
            id="inviteCode"
            name="inviteCode"
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            required
            className={`${fieldClass} font-mono uppercase`}
          />
        </div>
      )}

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
        {pending ? "Gönderiliyor…" : submitLabel}
      </button>
    </form>
  );
}
