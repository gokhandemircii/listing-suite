/**
 * A second version in a different register.
 *
 * Competing tools sell this as "five variants in five tones"; the useful part
 * is narrower. An agent who does not like the text they got wants another one
 * that is not simply a reshuffle, and the one thing that reliably makes a
 * different text out of the same facts is the register it is written in.
 *
 * Three things a tone may NOT do, and the instructions below are written so
 * it cannot:
 *
 * 1. Add a fact. Every tone writes from the same closed list (K2), and the
 *    verifier runs on the result either way.
 * 2. Describe the occupant. The standard does not bend for register
 *    (section 6.2) — a warmer tone is still about the house.
 * 3. Touch a number, a price or a unit. The house style owns those.
 *
 * The instruction goes BELOW the cache breakpoint, with the listing data: it
 * is variable, and anything variable above the breakpoint costs the cache on
 * every call (section 3).
 *
 * Pure module.
 */

export type ToneSlug = "default" | "plain" | "warm" | "premium";

export type Tone = {
  slug: ToneSlug;
  label: string;
  /** Appended to the input block. Empty for the default, which adds nothing. */
  instruction: string;
};

export const TONES: readonly Tone[] = [
  {
    slug: "default",
    label: "Olağan",
    instruction: "",
  },
  {
    slug: "plain",
    label: "Sade",
    instruction:
      "Bu sefer olabildiğince yalın yaz. Sıfatları azalt, cümleleri kısalt, " +
      "mülkü olduğu gibi anlat. Hiçbir şeyi övme; bilgiyi söyle ve geç.",
  },
  {
    slug: "warm",
    label: "Sıcak",
    instruction:
      "Bu sefer daha sıcak bir dille yaz. Evin içinde yaşamanın nasıl bir " +
      "şey olduğunu anlat — ama yalnızca ilan bilgilerinde yazanlardan yola " +
      "çıkarak, ve kimin yaşayacağına dair tek kelime etmeden.",
  },
  {
    slug: "premium",
    label: "Üst segment",
    instruction:
      "Bu sefer üst segment bir mülk için yazar gibi yaz: ölçülü, sakin, " +
      "ayrıntıya dikkat eden bir dil. Abartma, ünlem kullanma, " +
      '"lüks" ve "eşsiz" gibi kelimelere başvurma — ağırbaşlılık ' +
      "iddiadan değil, ayrıntıdan gelir.",
  },
];

export function isToneSlug(value: string): value is ToneSlug {
  return TONES.some((tone) => tone.slug === value);
}

export function toneInstruction(slug: ToneSlug): string {
  return TONES.find((tone) => tone.slug === slug)?.instruction ?? "";
}
