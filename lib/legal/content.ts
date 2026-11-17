/**
 * The terms of use and the privacy notice, as content rather than markup.
 *
 * Kept here so ./content.test.ts can hold them to section 12: two sentences
 * that must appear word for word, and a set of claims that must never appear
 * anywhere (K3). A page can be restyled without either check noticing; the
 * words are the part that matters.
 *
 * These are a draft. Section 12 requires a lawyer to read them before general
 * release, and nothing here is a substitute for that.
 */

export type LegalSection = { heading: string; paragraphs: string[] };

export type LegalDocument = {
  title: string;
  /** Shown under the title. */
  summary: string;
  sections: LegalSection[];
};

/** Section 12 requires this sentence, exactly. */
export const DRAFTS_SENTENCE =
  "Outputs are drafts. Review before publishing is the user's responsibility.";

/** Section 12 requires this sentence, exactly. */
export const NO_LEGAL_ADVICE_SENTENCE =
  "This product does not provide legal advice and does not assess compliance with the law of any country.";

export const TERMS: LegalDocument = {
  title: "Terms of use",
  summary:
    "What this service does, what it does not do, and what stays your responsibility.",
  sections: [
    {
      heading: "What this service is",
      paragraphs: [
        "Listing Suite takes the details of a property you are marketing and writes the text and documents you need to publish it: a listing description, a short description, social captions, a reel script, an email, a viewing invitation, a single-property page and a printable flyer.",
        "You enter the details once. Everything the service produces is written from those details and from nothing else.",
      ],
    },
    {
      heading: "Outputs are drafts",
      paragraphs: [
        DRAFTS_SENTENCE,
        "Read every output before you publish it, and change anything that is not right. You know the property and your market; the service does not. Publishing is an action you take, not one the service takes for you.",
        "The service is written to describe the property rather than the person who might live in it. That is a writing standard we hold ourselves to, and it is not a statement about the law.",
      ],
    },
    {
      heading: "No legal advice",
      paragraphs: [
        NO_LEGAL_ADVICE_SENTENCE,
        "Property marketing is regulated differently in every market, and what you must disclose, how you must describe a property and what you may say about it are questions for you and your own advisers.",
        "The disclosure block is a case in point. The service prints, underneath every output, exactly the text you entered in your settings. It does not check that text, does not know what your market requires, and does not fill it in for you. What it says is yours.",
      ],
    },
    {
      heading: "Your details, your responsibility",
      paragraphs: [
        "You are responsible for the accuracy of everything you enter: the address, the measurements, the price, the features and the photographs. The service writes from what you give it, so a wrong number in becomes a wrong number out.",
        "You confirm that you have the right to market the property and to use the photographs you upload.",
      ],
    },
    {
      heading: "Photographs",
      paragraphs: [
        "Your photographs are never edited. The service resizes them, converts the format and orders them. It does not retouch, restage, remove objects, replace skies or generate any part of an image, and it never will.",
        "When you upload photographs you are asked whether any of them were virtually staged by a third party. Answering is not optional. Photographs you mark are labelled where they appear in marketing material, and a line saying so is added to the text. Answering that question accurately is your responsibility.",
        "The set prepared for property portals carries no watermark, logo, contact details or text of any kind, because that is what portals generally require. The set prepared for your own channels may carry your branding.",
      ],
    },
    {
      heading: "Acceptable use",
      paragraphs: [
        "Use the service for properties you are genuinely marketing. Do not use it to produce text about a property that does not exist, that you have no right to market, or that you have no intention of selling or letting.",
        "Do not attempt to make the service produce text about the people who might live somewhere rather than about the property itself.",
      ],
    },
    {
      heading: "Availability and changes",
      paragraphs: [
        "The service is provided as it is, and we do not promise it will be available without interruption. We may change how it works, add outputs, or stop offering parts of it.",
        "We may change these terms. If we do, the version on this page is the one that applies, and material changes will be notified to the address on your account.",
      ],
    },
    {
      heading: "Ending your use of the service",
      paragraphs: [
        "You can stop using the service at any time. Deleting a listing removes that listing, its photographs, the outputs written for it and the records of how they were checked.",
        "We may end an account that is being used in a way these terms do not allow.",
      ],
    },
    {
      heading: "Liability",
      paragraphs: [
        "The service produces drafts for you to review. We are not responsible for what you publish, for the consequences of publishing it, or for anything that follows from a detail you entered.",
        "Nothing in these terms limits liability that cannot be limited under the law that applies to you.",
      ],
    },
  ],
};

export const PRIVACY: LegalDocument = {
  title: "Privacy",
  summary: "What is stored, why, who processes it, and how to remove it.",
  sections: [
    {
      heading: "What is stored",
      paragraphs: [
        "Your account: the email address you signed up with, your name, your country, your currency and your unit preference. Your phone number if you enter one.",
        "Your listings: the details of each property you enter, the features you select, the photographs you upload and any brand material you add.",
        "What is produced: every output written for a listing, each version of it, and a record of how each one was checked before it was delivered.",
      ],
    },
    {
      heading: "Why it is stored",
      paragraphs: [
        "To run the service. The details of a listing are what the outputs are written from, and the outputs are what you came for.",
        "The check records exist so that what was produced can be accounted for later. They are written once and never edited, which is deliberate: a record that can be revised afterwards is not a record.",
      ],
    },
    {
      heading: "Who else processes it",
      paragraphs: [
        "Supabase stores the database, the files and the accounts.",
        "Anthropic receives the details of a listing and the text written from them, in order to write and check that text. It does not receive your email address, your phone number or your brand material.",
        "Vercel runs the service and receives the ordinary request information any website receives.",
      ],
    },
    {
      heading: "Photographs",
      paragraphs: [
        "Photographs are stored privately. They are not public, and they are served to your browser through links that expire.",
        "A property page you publish is public by design, and the photographs on it are visible to anyone with the address. That is what the page is for.",
      ],
    },
    {
      heading: "Removing it",
      paragraphs: [
        "Deleting a listing deletes everything attached to it: its photographs, its outputs, every version of them and the records of how they were checked.",
        "To remove your account and everything in it, write to us from the address on the account.",
        "A published property page stops being served as soon as its listing is deleted. Search engines and anyone who saved a copy are outside what we can reach.",
      ],
    },
    {
      heading: "Contact",
      paragraphs: [
        "Write to us at the address given in your account settings, and say what you would like removed or corrected.",
      ],
    },
  ],
};

/**
 * Claim-shaped language K3 forbids everywhere in the product.
 *
 * Note what is NOT on this list: the word "compliance" on its own. One of the
 * two sentences section 12 requires contains it — "does not assess compliance
 * with the law of any country" — and a blanket ban would make the required
 * wording impossible. The rule was never about the word; it is about claiming
 * the thing.
 */
export const FORBIDDEN_CLAIMS: readonly string[] = [
  // Turkish, because the product is (A16.11). These are what K3 forbids once
  // the screens are in Turkish; the English list below is what it forbade
  // before, and it stays because code, comments and prompts are still English.
  //
  // Stems, not whole words, and Turkish agglutination makes that cheap:
  // "garanti" also catches garantisi, garantili, garanti ederiz, uygunluk
  // garantisi. One entry, the whole family.
  "garanti",

  // "uygun" and "uyumlu" on their own are NOT here and must not be. They are
  // ordinary Turkish — uygun fiyat, mobil uyumlu, formata uygun — and banning
  // them would make this check noise, which is how a check gets switched off.
  // Only the collocations that actually claim something about the law:
  "mevzuata uygun",
  "mevzuata uyumlu",
  "yasaya uygun",
  "yasalara uygun",
  "yasal uygunluk",
  "yasal olarak güvenli",
  "yasal güvence",
  "hukuka uygun",
  "hukuki uygunluk",
  "hukuki güvence",
  "kanuna uygun",
  "kanunlara uygun",
  "kvkk uyumlu",
  "kvkk uygun",

  // English. Still load-bearing: identifiers, comments and every file under
  // /lib/ai/prompts are English by section 8, and the prompts are excluded
  // from the repo sweep but these words can still reach a screen through a
  // stray label.
  "guarantee",
  "guaranteed",
  "guarantees",
  "is compliant",
  "fully compliant",
  "legally compliant",
  "ensures compliance",
  "ensure compliance",
  "legally safe",
  "fair housing approved",
  "fair housing compliant",
  "compliance guaranteed",
];

/**
 * Lowercases text for the K3 sweep in a way that catches both languages.
 *
 * Neither casing rule alone is enough, and the failure is silent either way.
 * Default toLowerCase turns "İ" into "i" plus a combining dot, so "HUKUKİ
 * UYGUNLUK" stops matching "hukuki uygunluk". Turkish casing turns "I" into
 * "ı", so "IS COMPLIANT" stops matching "is compliant". A term found under
 * either rule is a hit — a false positive here costs one renamed label, a
 * false negative costs the rule.
 */
export function foldForSweep(text: string): string[] {
  return [text.toLowerCase(), text.toLocaleLowerCase("tr")];
}
