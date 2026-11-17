import { describe, expect, it } from "vitest";

import {
  FALLBACK_AUTH_MESSAGE,
  MAPPED_AUTH_CODES,
  authErrorMessage,
} from "./messages";

describe("Supabase auth errors in Turkish", () => {
  it("translates the codes a user actually hits", () => {
    expect(authErrorMessage({ code: "invalid_credentials" })).toBe(
      "E-posta adresi veya şifre hatalı.",
    );
    expect(authErrorMessage({ code: "user_already_exists" })).toContain(
      "zaten var",
    );
  });

  it("says the same thing for a wrong password and an unknown address", () => {
    // Not a nicety: two different messages turn the sign-in form into a way
    // of asking whether an address has an account here.
    expect(authErrorMessage({ code: "invalid_credentials" })).toBe(
      authErrorMessage({ code: "user_not_found" }),
    );
  });

  it("falls back rather than leaking English for an unmapped code", () => {
    expect(authErrorMessage({ code: "something_new_in_the_sdk" })).toBe(
      FALLBACK_AUTH_MESSAGE,
    );
  });

  it("survives the shapes an SDK error can actually arrive in", () => {
    for (const shape of [null, undefined, "boom", 42, {}, { code: 7 }]) {
      expect(authErrorMessage(shape)).toBe(FALLBACK_AUTH_MESSAGE);
    }
  });

  it("never puts English in front of the user", () => {
    // The whole point of the module. If a message is ever pasted in from the
    // SDK, this catches it.
    const english = /\b(invalid|password|email|user|already|请|error)\b/i;
    for (const code of MAPPED_AUTH_CODES) {
      const message = authErrorMessage({ code });
      expect(message, `${code}: ${message}`).not.toMatch(english);
    }
    expect(FALLBACK_AUTH_MESSAGE).not.toMatch(english);
  });

  it("writes Turkish with its diacritics", () => {
    // Section 8: "Sifre" instead of "Şifre" is a defect, not a style choice.
    // Every mapped message should contain at least one Turkish-specific
    // letter or be plainly ASCII-clean prose; these two carry them.
    expect(authErrorMessage({ code: "invalid_credentials" })).toContain("ş");
    expect(authErrorMessage({ code: "weak_password" })).toContain("ğ");
  });
});
