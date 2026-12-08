/**
 * The rule-based writer: every output type, composed from the listing alone.
 *
 * Two jobs, and they are the same code on purpose.
 *
 * 1. Without an API key the product has nothing to show. This writer fills
 *    that gap so the whole flow — listing, outputs, flyer, property page —
 *    can be walked through offline. What it produces is labelled as its own
 *    thing in the interface and is never written to `assets`: a template text
 *    has not been through the standard gate, and K11 says an output row
 *    cannot exist without the review that passed it. A preview is honest; a
 *    stored row claiming a review that never ran is not.
 *
 * 2. It is the baseline the generated copy is measured against. "The model
 *    plus an invisible quality gate" is only a claim until there is something
 *    to compare it with, and the comparison has to be a real alternative
 *    rather than a straw man — so this writer is held to the same standard
 *    the model is, and satisfies most of it by construction.
 *
 * What it cannot do is the point of the comparison. It never invents a fact,
 * because it only has the listing; it never describes an occupant, because it
 * has no sentence that could; and it never reads well, because a sentence
 * assembled from slots is a sentence assembled from slots.
 *
 * Pure module: no model, no database, no clock.
 *
 * Turkish suffixes are the one thing this writer must not attempt. Section 8
 * forbids inflecting a data value in code — the ending depends on the vowels
 * and the final consonant of the word before it, and for a foreign place name
 * on how it is pronounced. So every data value here sits after a colon or
 * behind a comma, where no ending is needed. That is also why the result
 * reads flatter than the model's: avoiding the suffix is free for a machine
 * and costs the prose its rhythm.
 */

import { PROPERTY_TYPE_LABELS } from "@/lib/listings/form";

import type { PromptFacts } from "./context";
import type { TextOutputType } from "./outputs";

/** Non-empty parts joined by a separator, so an absent spec leaves no gap. */
function join(parts: readonly (string | undefined)[], separator: string): string {
  return parts.filter((part): part is string => !!part && part.trim() !== "").join(separator);
}

function typeLabel(facts: PromptFacts): string {
  return PROPERTY_TYPE_LABELS[facts.propertyType];
}

/** "Kadıköy, İstanbul" — never followed by a suffix, so never inflected. */
function place(facts: PromptFacts): string {
  return join([facts.address.locality, facts.address.adminArea], ", ");
}

/** "3 yatak odası · 2 banyo · 135 m²" — only what the listing records. */
function specLine(facts: PromptFacts): string {
  const { beds, baths, rooms, interiorArea, lotArea, yearBuilt } = facts.specs;
  return join(
    [
      beds !== undefined ? `${beds} yatak odası` : undefined,
      baths !== undefined ? `${baths} banyo` : undefined,
      rooms !== undefined ? `${rooms} oda` : undefined,
      interiorArea,
      lotArea ? `arsa ${lotArea}` : undefined,
      yearBuilt !== undefined ? `${yearBuilt} yapımı` : undefined,
    ],
    " · ",
  );
}

/**
 * "3 yatak odalı, 135 m² daire" — the headline phrase.
 *
 * The suffix here is on "oda", a word this file owns, not on a value that
 * arrived from the database, so it is safe to write.
 */
function headlinePhrase(facts: PromptFacts): string {
  const { beds, interiorArea } = facts.specs;
  const type = `${kindWord(facts)} ${typeLabel(facts).toLocaleLowerCase("tr")}`;
  const qualifiers = join(
    [beds !== undefined ? `${beds} yatak odalı` : undefined, interiorArea],
    ", ",
  );
  return qualifiers === "" ? type : `${type}, ${qualifiers}`;
}

function featureLine(facts: PromptFacts, limit = facts.features.length): string {
  const shown = facts.features.slice(0, limit);
  return shown.length === 0 ? "" : shown.join(", ");
}

/**
 * "Fiyat: 8.750.000 TL" or "Aylık kira: 45.000 TL".
 *
 * The same number means two things, and the label is the only thing that says
 * which. A rental figure printed under "Fiyat" reads as a sale price, which is
 * the one error in this file a reader would act on.
 */
function priceLine(facts: PromptFacts): string | undefined {
  if (!facts.price) return undefined;
  return facts.listingKind === "rent"
    ? `Aylık kira: ${facts.price}`
    : `Fiyat: ${facts.price}`;
}

/** Depozito, and only on a rental — a sale never carries one. */
function depositLine(facts: PromptFacts): string | undefined {
  return facts.deposit ? `Depozito: ${facts.deposit}` : undefined;
}

/** "Satılık" / "Kiralık", for the lines that open with it. */
function kindWord(facts: PromptFacts): string {
  return facts.listingKind === "rent" ? "Kiralık" : "Satılık";
}

// --- One writer per output type ----------------------------------------------

function listingDescription(facts: PromptFacts): string {
  const paragraphs = [
    join([headlinePhrase(facts), `Konum: ${place(facts)}`], ". ") + ".",
    specLine(facts) ? `Mülk bilgileri: ${specLine(facts)}.` : "",
    facts.features.length > 0 ? `Özellikler: ${featureLine(facts)}.` : "",
    join(
      [priceLine(facts), depositLine(facts), "Görmek için randevu alabilirsiniz"],
      ". ",
    ) + ".",
  ];
  return paragraphs.filter((p) => p.trim() !== "" && p !== ".").join("\n\n");
}

function shortDescription(facts: PromptFacts): string {
  return `${headlinePhrase(facts)}. Konum: ${place(facts)}.`;
}

function socialCaption(facts: PromptFacts): string {
  const captions: string[] = [];

  captions.push(join([headlinePhrase(facts), `Konum: ${place(facts)}`], "\n"));

  const numbers = join(
    [specLine(facts), priceLine(facts), depositLine(facts)],
    "\n",
  );
  if (numbers) captions.push(`Rakamlarla:\n${numbers}`);

  if (facts.features.length > 0) {
    captions.push(`Öne çıkanlar:\n${featureLine(facts, 4)}`);
  }

  captions.push(
    join(
      [
        `Yeni ilan: ${kindWord(facts)} ${typeLabel(facts).toLocaleLowerCase("tr")}`,
        `Konum: ${place(facts)}`,
        priceLine(facts),
      ],
      "\n",
    ),
  );

  return captions.join("\n---\n");
}

function reelScript(facts: PromptFacts): string {
  const beats: [string, string][] = [["Binanın ön cephesi", `${headlinePhrase(facts)}.`]];

  const place_ = place(facts);
  if (place_) beats.push(["Sokaktan geniş plan", `Konum: ${place_}.`]);

  for (const room of facts.photoRooms.slice(0, 4)) {
    beats.push([room, `${room}.`]);
  }

  if (facts.features.length > 0) {
    beats.push(["Öne çıkan detay", `${featureLine(facts, 3)}.`]);
  }
  if (facts.price) beats.push(["Dış cephe, kapanış", `${facts.price}.`]);
  beats.push(["Kapanış", "Görmek için randevu alabilirsiniz."]);

  return beats.map(([shot, say]) => `SHOT: ${shot}\nSAY: ${say}`).join("\n\n");
}

function email(facts: PromptFacts): string {
  const subject = join(
    [
      `Yeni ilan: ${kindWord(facts)} ${typeLabel(facts).toLocaleLowerCase("tr")}`,
      place(facts),
    ],
    " — ",
  );
  const body = [
    `Yeni bir ilan yayına girdi: ${headlinePhrase(facts)}. Konum: ${place(facts)}.`,
    join(
      [
        specLine(facts) ? `Mülk bilgileri: ${specLine(facts)}.` : undefined,
        facts.features.length > 0 ? `Özellikler: ${featureLine(facts)}.` : undefined,
        priceLine(facts) ? `${priceLine(facts)}.` : undefined,
      ],
      " ",
    ),
    "Görmek isterseniz bu e-postayı yanıtlamanız yeterli.",
  ]
    .filter((p) => p.trim() !== "")
    .join("\n\n");

  return `SUBJECT: ${subject}\nBODY:\n${body}`;
}

function landingPage(facts: PromptFacts): string {
  const headline = join([headlinePhrase(facts), place(facts)], " — ");
  const opening = `${headlinePhrase(facts)}. Konum: ${place(facts)}.`;
  const detail = [
    specLine(facts) ? `Mülk bilgileri: ${specLine(facts)}.` : "",
    facts.features.length > 0 ? `Özellikler: ${featureLine(facts)}.` : "",
    priceLine(facts) ? `${priceLine(facts)}.` : "",
  ]
    .filter((p) => p !== "")
    .join("\n\n");

  return `HEADLINE: ${headline}\nOPENING:\n${opening}\nDETAIL:\n${detail}`;
}

function viewingInvite(facts: PromptFacts): string {
  // "daireyi", "arsayı", "iş yerini" — the accusative differs with the
  // vowels and the final letter of the label, which is section 8's rule
  // exactly. A fixed noun this file owns takes the ending instead.
  return [
    `Sizi bu mülkü yerinde görmeye davet ediyoruz.`,
    `${headlinePhrase(facts)}. Konum: ${place(facts)}.`,
    join(
      [
        specLine(facts) ? `Mülk bilgileri: ${specLine(facts)}.` : undefined,
        facts.features.length > 0 ? `Özellikler: ${featureLine(facts, 5)}.` : undefined,
        "Uygun bir saat için bize ulaşabilirsiniz.",
      ],
      " ",
    ),
  ].join("\n\n");
}

/**
 * The chat message. Lines rather than sentences, because it is read on a
 * phone: what it is, the figures underneath each other, a couple of features,
 * and one closing line that asks for a time rather than for a call.
 */
function whatsappMessage(facts: PromptFacts): string {
  return [
    `${headlinePhrase(facts)}. Konum: ${place(facts)}.`,
    priceLine(facts),
    depositLine(facts),
    facts.monthlyDues ? `Aidat: ${facts.monthlyDues}` : undefined,
    facts.features.length > 0 ? featureLine(facts, 3) : undefined,
    "Uygun bir gün söylerseniz gezdirebilirim.",
  ]
    .filter((entry): entry is string => entry !== undefined && entry !== "")
    .join("\n");
}

const WRITERS: Readonly<Record<TextOutputType, (facts: PromptFacts) => string>> = {
  listing_description: listingDescription,
  short_description: shortDescription,
  social_caption: socialCaption,
  reel_script: reelScript,
  email,
  landing_page: landingPage,
  viewing_invite: viewingInvite,
  whatsapp_message: whatsappMessage,
};

/**
 * The body for one output type, in the same shape the model is asked for, so
 * the same parser reads both.
 *
 * `characterLimit` is the budget the body must fit, already reduced by
 * whatever the system appends (K6, K7). Trimming here is last-resort: the
 * writers are built to come in short, and a text that needed cutting is cut
 * at a sentence end rather than mid-word.
 */
/**
 * Shown wherever template output appears, so it is never mistaken for the
 * product's own output.
 *
 * It sits in this module rather than next to `modelMode()` because a client
 * component renders it, and that module is server-only (K9). Three sentences,
 * and each one is load-bearing: where the text came from, that it has not been
 * through the standard, and that it has not been stored.
 */
export const TEMPLATE_MODE_NOTICE =
  "Şablon modu: model anahtarı tanımlı olmadığı için bu metinler ilan " +
  "bilgilerinden kural tabanlı yazıldı. Yazım standardı denetiminden " +
  "geçmediler ve kaydedilmediler — yalnızca önizlemedir.";

/**
 * The same preview, shown when the model was configured but could not be
 * reached — an expired key, an outage, a rate limit.
 *
 * It appears BESIDE the failures, never instead of them. Swallowing the error
 * would turn an outage into a product that silently got worse, which is the
 * one thing a preview must not do; showing both means the agent knows exactly
 * what happened and still has something to work from.
 */
export const TEMPLATE_FALLBACK_NOTICE =
  "Modele şu anda ulaşılamıyor. Aşağıdaki metinler, beklerken bir şeyiniz olsun " +
  "diye ilan bilgilerinden kural tabanlı yazıldı. Yazım standardı denetiminden " +
  "geçmediler ve kaydedilmediler — yalnızca önizlemedir.";

export function writeFromTemplate(
  type: TextOutputType,
  facts: PromptFacts,
  characterLimit: number,
): string {
  const body = WRITERS[type](facts).trim();
  if (body.length <= characterLimit) return body;

  const cut = body.slice(0, characterLimit);
  const lastStop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(".\n"));
  return (lastStop > 0 ? cut.slice(0, lastStop + 1) : cut.trimEnd()).trim();
}
