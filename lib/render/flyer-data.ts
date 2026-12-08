/**
 * What goes on a flyer, decided before anything is drawn.
 *
 * Pure module: no PDF library, no database, no images. The judgements — which
 * sentence leads, which specs are worth a line, how the address stacks — are
 * all here where they can be tested, and lib/render/flyer.tsx only lays out
 * what this returns.
 */

import { describeFeature, type ListingContext } from "@/lib/ai/context";
import { COUNTRIES } from "@/lib/geo/countries";
import { PROPERTY_TYPE_LABELS } from "@/lib/listings/form";
import { formatPrice } from "@/lib/money/format";
import { VIRTUALLY_STAGED_NOTICE } from "@/lib/photos/sets";
import { formatInteriorArea, formatLotArea } from "@/lib/units/convert";

export type FlyerTemplate = "photo" | "detail";

export type FlyerSpec = { label: string; value: string };

export type FlyerContent = {
  /** Two or three lines, largest first. */
  addressLines: string[];
  propertyType: string;
  price: string | null;
  specs: FlyerSpec[];
  /** One sentence at the top. */
  headline: string;
  /** The longer text, for the template that has room for it. */
  body: string | null;
  features: string[];
  /** K6. Printed on the flyer when any photograph was staged. */
  stagedNotice: string | null;
  /** K7. Printed at the foot, verbatim. */
  disclosureBlock: string;
  agent: { name: string; phone: string | null };
};

/** The first sentence of a paragraph, or the whole thing if it is one. */
export function firstSentence(text: string): string {
  const trimmed = text.trim().replace(/\s+/g, " ");
  const match = trimmed.match(/^.*?[.!?](?=\s|$)/);
  return (match?.[0] ?? trimmed).trim();
}

/**
 * A flyer is read from across a room, so the address stacks rather than
 * running on: street first and largest, then the town, then the wider area.
 * Empty levels are dropped rather than leaving a blank line.
 */
export function addressLines(context: ListingContext): string[] {
  const { address } = context;

  const second = [address.locality, address.postalCode]
    .filter((part): part is string => Boolean(part))
    .join(" ");

  const third = [address.adminArea, countryName(address.countryCode)]
    .filter((part): part is string => Boolean(part))
    .join(", ");

  return [address.line, second, third].filter((line) => line.trim() !== "");
}

function countryName(code: string): string {
  return COUNTRIES.find((country) => country.code === code)?.name ?? code;
}

/**
 * The numbers worth a box of their own.
 *
 * Only what the listing actually records. A flyer with "Bedrooms —" printed on
 * it looks like a mistake, so an absent spec produces no box rather than an
 * empty one.
 */
export function flyerSpecs(context: ListingContext): FlyerSpec[] {
  const specs: FlyerSpec[] = [];
  const { beds, baths, rooms, areaSqm, lotSqm, yearBuilt } = context.specs;

  if (beds !== undefined) specs.push({ label: "Bedrooms", value: String(beds) });
  if (baths !== undefined) specs.push({ label: "Bathrooms", value: String(baths) });
  if (rooms !== undefined) specs.push({ label: "Rooms", value: String(rooms) });

  if (areaSqm !== undefined) {
    specs.push({
      label: "Interior",
      value: formatInteriorArea(areaSqm, context.unitPreference),
    });
  }
  if (lotSqm !== undefined) {
    specs.push({ label: "Lot", value: formatLotArea(lotSqm, context.unitPreference) });
  }
  if (yearBuilt !== undefined) {
    specs.push({ label: "Built", value: String(yearBuilt) });
  }

  return specs;
}

/**
 * Assembles the flyer's text.
 *
 * The headline prefers the short description, because that is already written
 * to be read in one glance. Falling back to the first sentence of the long one
 * is better than falling back to nothing, and better than printing a paragraph
 * where a line belongs.
 */
export function flyerContent(
  context: ListingContext,
  text: { description: string | null; shortDescription: string | null },
): FlyerContent {
  const headlineSource =
    text.shortDescription?.trim() ||
    (text.description ? firstSentence(text.description) : "") ||
    // "Bath'ta müstakil ev" would read better, but the locative suffix agrees
    // with the vowels and the final consonant of whatever precedes it, and for
    // a foreign place name that follows how a Turkish speaker says it — which
    // code cannot know. A wrong suffix on a flyer the agent hands to a client
    // reads as illiterate, so this composes a form that needs no suffix at all.
    // Section 8 keeps that as a standing rule for generated Turkish.
    `${PROPERTY_TYPE_LABELS[context.propertyType]} — ${context.address.locality}`;

  // The body is the long description, minus the sentence already used as the
  // headline — repeating it on a one-page document reads as an error.
  let body: string | null = null;
  if (text.description) {
    const full = text.description.trim();
    const opening = firstSentence(full);
    body =
      headlineSource === opening ? full.slice(opening.length).trim() || null : full;
  }

  return {
    addressLines: addressLines(context),
    propertyType: `${
      context.listingKind === "rent" ? "Kiralık" : "Satılık"
    } ${PROPERTY_TYPE_LABELS[context.propertyType].toLocaleLowerCase("tr")}`,
    // On a rental the figure is a month's rent, and a printed sheet is the
    // one place nobody can hover for a tooltip: the "/ ay" has to be on the
    // paper or the number reads as a sale price.
    price: context.price
      ? context.listingKind === "rent"
        ? `${formatPrice(context.price.minorUnits, context.price.currencyCode)} / ay`
        : formatPrice(context.price.minorUnits, context.price.currencyCode)
      : null,
    specs: flyerSpecs(context),
    headline: headlineSource,
    body,
    features: context.features.map(describeFeature),
    stagedNotice: context.photos.some((photo) => photo.isVirtuallyStaged)
      ? VIRTUALLY_STAGED_NOTICE
      : null,
    disclosureBlock: context.disclosureBlock,
    agent: { name: context.agent.name, phone: context.agent.phone ?? null },
  };
}

/**
 * How many features a template can show before the page stops being a flyer.
 * The rest are not printed; the listing has them all.
 */
export const FEATURE_LIMIT: Readonly<Record<FlyerTemplate, number>> = {
  photo: 8,
  detail: 16,
};

export function visibleFeatures(
  content: FlyerContent,
  template: FlyerTemplate,
): string[] {
  return content.features.slice(0, FEATURE_LIMIT[template]);
}
