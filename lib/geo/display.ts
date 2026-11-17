/**
 * Country and currency names in Turkish, for anything a user reads (A16.11).
 *
 * The lists under /lib/geo and /lib/money are GENERATED and English, and
 * section 8 forbids editing them by hand. They are not the problem: a code is
 * the canonical datum (section 5) and a name is presentation. So the codes
 * stay where they are and the Turkish comes from ICU at render time, which
 * also means the two never drift apart.
 *
 * Sorting lives here too, and it is not optional. A list ordered by English
 * name puts Ireland before Italy and leaves Turkish readers hunting; worse, a
 * default sort of Turkish text puts "Çad" after "Zimbabve", because ç sorts
 * past z in code-point order. Every list a user scans goes through sortByName.
 */

const COUNTRY_NAMES = new Intl.DisplayNames(["tr"], { type: "region" });
const CURRENCY_NAMES = new Intl.DisplayNames(["tr"], { type: "currency" });

/** Turkish collation. Section 8: localeCompare is always called with "tr". */
const COLLATOR = new Intl.Collator("tr", { sensitivity: "base" });

export type NamedOption = { readonly code: string; readonly name: string };

/**
 * Turkish name for an ISO 3166-1 alpha-2 code, falling back to the English
 * name we already have.
 *
 * The fallback is for codes ICU does not resolve, where it hands the input
 * back and a dropdown would show "XX" as its own label. XK (Kosovo) was the
 * expected case — no officially assigned code — but Turkish ICU names it
 * "Kosova", so in practice nothing in the generated list needs the fallback
 * today. It stays for the next code that does, and the test pins both.
 */
export function countryName(code: string, fallback: string): string {
  try {
    const name = COUNTRY_NAMES.of(code);
    return name && name !== code ? name : fallback;
  } catch {
    return fallback;
  }
}

/** Turkish name for an ISO 4217 code, falling back to the English name. */
export function currencyName(code: string, fallback: string): string {
  try {
    const name = CURRENCY_NAMES.of(code);
    return name && name !== code ? name : fallback;
  } catch {
    return fallback;
  }
}

/** Sorts by Turkish name. Returns a new array; the generated lists are readonly. */
export function sortByName<T extends NamedOption>(options: readonly T[]): T[] {
  return [...options].sort((a, b) => COLLATOR.compare(a.name, b.name));
}

/** The generated country list, named and ordered for a Turkish reader. */
export function countryOptions(
  countries: readonly NamedOption[],
): NamedOption[] {
  return sortByName(
    countries.map(({ code, name }) => ({ code, name: countryName(code, name) })),
  );
}

/** The generated currency list, named and ordered for a Turkish reader. */
export function currencyOptions(
  currencies: readonly NamedOption[],
): NamedOption[] {
  return sortByName(
    currencies.map(({ code, name }) => ({
      code,
      name: currencyName(code, name),
    })),
  );
}
