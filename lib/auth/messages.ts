/**
 * Supabase auth errors, in Turkish (A16.11).
 *
 * The SDK returns English prose, and handing error.message to the user was
 * fine while the product was English. It is the most-read text in the app —
 * every mistyped password goes through here — so it cannot stay English.
 *
 * Keyed on error.code, not on the message. Codes are a stable contract;
 * message wording changes between SDK releases and would strand the mapping
 * silently, leaving English text on screen with nothing failing.
 */

/**
 * One message for a wrong password and for an address with no account.
 *
 * Supabase deliberately conflates the two, and so does this: a form that
 * distinguishes them tells an attacker which addresses are registered. The
 * wording stays vague on purpose — do not "improve" it into something
 * specific.
 */
const INVALID_CREDENTIALS = "E-posta adresi veya şifre hatalı.";

const BY_CODE: Readonly<Record<string, string>> = {
  invalid_credentials: INVALID_CREDENTIALS,
  user_not_found: INVALID_CREDENTIALS,

  email_not_confirmed:
    "Bu hesabın e-postası henüz doğrulanmamış. Size gönderdiğimiz doğrulama " +
    "bağlantısını açın.",
  user_already_exists: "Bu e-posta adresiyle bir hesap zaten var.",
  email_exists: "Bu e-posta adresiyle bir hesap zaten var.",

  weak_password:
    "Şifre yeterince güçlü değil. Daha uzun bir şifre deneyin.",
  same_password: "Yeni şifre eskisiyle aynı olamaz.",

  over_request_rate_limit:
    "Çok fazla deneme yapıldı. Birkaç dakika bekleyip tekrar deneyin.",
  over_email_send_rate_limit:
    "Çok fazla e-posta gönderildi. Birkaç dakika bekleyip tekrar deneyin.",

  otp_expired:
    "Bu bağlantının süresi dolmuş. Giriş ekranından yeni bir tane isteyin.",
  validation_failed: "Girilen bilgilerde bir sorun var. Kontrol edip tekrar deneyin.",
  signup_disabled: "Şu anda yeni hesap açılışı kapalı.",
  email_address_invalid: "Bu e-posta adresi geçerli görünmüyor.",
};

/** Shown when the code is one we have not mapped. Says nothing specific. */
export const FALLBACK_AUTH_MESSAGE =
  "İşlem tamamlanamadı. Lütfen tekrar deneyin.";

/**
 * Turkish text for a Supabase auth error.
 *
 * Takes the whole error rather than a code so the call sites stay one line,
 * and tolerates the shapes the SDK actually produces — a missing code, or an
 * error object that is not one at all.
 */
export function authErrorMessage(error: unknown): string {
  if (typeof error !== "object" || error === null) return FALLBACK_AUTH_MESSAGE;

  const code = (error as { code?: unknown }).code;
  if (typeof code !== "string") return FALLBACK_AUTH_MESSAGE;

  return BY_CODE[code] ?? FALLBACK_AUTH_MESSAGE;
}

/** The codes with a Turkish message, for the test to walk. */
export const MAPPED_AUTH_CODES: readonly string[] = Object.keys(BY_CODE);
