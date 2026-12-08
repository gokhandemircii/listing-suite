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

const fieldClass = "ui-field";

export function AuthForm({
  action,
  submitLabel,
  withPasswordConfirmation = false,
  withInviteCode = false,
}: Props) {
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div>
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

      <div>
        <label htmlFor="password" className="ui-label">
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
        <div>
          <label htmlFor="confirmPassword" className="ui-label">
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
        <div>
          <label htmlFor="inviteCode" className="ui-label">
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
        <p role="alert" className="ui-error">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className={`btn-primary mt-1 w-full${pending ? " is-busy" : ""}`}
      >
        {submitLabel}
      </button>
    </form>
  );
}
