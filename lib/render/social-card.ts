import type { ListingContext } from "@/lib/ai/context";
import { PROPERTY_TYPE_LABELS } from "@/lib/listings/form";
import { formatListingPrice } from "@/lib/money/format";
import { formatInteriorArea, formatLotArea } from "@/lib/units/convert";

/**
 * The listing as a picture: what every competitor hands the agent and this
 * product did not.
 *
 * The eight outputs are text, and text is what a portal wants. Instagram and
 * WhatsApp status want an image, and the agent was making one by hand — a
 * screenshot of the flyer, or the photograph with the price typed over it in
 * whatever the phone offered. Section 4 has listed `lib/render/social` since
 * the first day and nothing ever filled it in.
 *
 * Drawn in the browser rather than on the server, for one reason that
 * decides the rest: the fonts. A server-side composite would render text
 * through whatever faces the host happens to carry, which is how the first
 * flyer printed "0stanbul" (section 3). The browser already has the app's
 * own webfont loaded and already shapes Turkish correctly.
 *
 * K1 holds: the photograph's own pixels are never edited. The card places
 * brand elements over a marketing-set rendering, which is the one set where
 * K5 allows an overlay — and that rendering already carries the staging
 * label where K6 requires one, because it is the same bytes the marketing
 * download serves.
 */

export const SOCIAL_FORMATS = [
  { slug: "square", label: "Kare gönderi", width: 1080, height: 1080 },
  { slug: "story", label: "Hikâye", width: 1080, height: 1920 },
] as const;

export type SocialFormat = (typeof SOCIAL_FORMATS)[number]["slug"];

export function isSocialFormat(value: string): value is SocialFormat {
  return SOCIAL_FORMATS.some((format) => format.slug === value);
}

export function socialFormat(slug: SocialFormat) {
  return SOCIAL_FORMATS.find((format) => format.slug === slug) ?? SOCIAL_FORMATS[0];
}

export type SocialCardContent = {
  /** "Satılık daire" — the register first, because it is what a scroll reads. */
  kind: string;
  /** Already formatted, with "/ ay" on a rental (lib/money/format). */
  price: string;
  /** Where it is. Not the street line — see below. */
  place: string;
  /** Short phrases, at most four. */
  specs: string[];
  agentName: string;
  agentPhone: string | null;
  /** K7. Printed as entered; never rewritten, never shortened. */
  disclosure: string;
};

/**
 * At most four, in the order a buyer reads them.
 *
 * Phrases rather than label/value pairs: a card is read in a second and
 * "Yatak odası — 3" costs a beat that "3 yatak odası" does not. Nothing
 * absent is printed, so a listing without a bathroom count shows no bathroom
 * phrase rather than an empty one (the flyer learned this first).
 *
 * No case endings are attached to a value anywhere here (section 8).
 */
export function socialSpecs(context: ListingContext): string[] {
  const { beds, baths, rooms, areaSqm, lotSqm } = context.specs;
  const specs: string[] = [];

  // The room pattern is how a Turkish listing is read, so it goes first and
  // as one phrase when both halves are known.
  if (beds !== undefined && rooms !== undefined && rooms > beds) {
    specs.push(`${beds}+${rooms - beds}`);
  } else if (beds !== undefined) {
    specs.push(`${beds} yatak odası`);
  } else if (rooms !== undefined) {
    specs.push(`${rooms} oda`);
  }

  if (baths !== undefined) specs.push(`${baths} banyo`);
  if (areaSqm !== undefined) {
    specs.push(formatInteriorArea(areaSqm, context.unitPreference));
  }
  // Land has no interior, and on a plot the lot size is the only number that
  // matters — so it earns its place only when there is room left.
  if (lotSqm !== undefined && specs.length < 4) {
    specs.push(`${formatLotArea(lotSqm, context.unitPreference)} arsa`);
  }

  return specs.slice(0, 4);
}

/**
 * Everything the card prints.
 *
 * The street line is deliberately left out. A card is posted to strangers,
 * the flat number adds nothing to a scroll, and the property page — which
 * does carry the address — is one tap away. The flyer is handed to someone
 * who is already standing in the room; that is a different document.
 */
export function socialCardContent(context: ListingContext): SocialCardContent {
  const kindWord = context.listingKind === "rent" ? "Kiralık" : "Satılık";
  const typeLabel = (
    PROPERTY_TYPE_LABELS[context.propertyType] ?? context.propertyType
  ).toLocaleLowerCase("tr");

  const place = [context.address.locality, context.address.adminArea]
    .filter((part): part is string => Boolean(part && part.trim() !== ""))
    // A listing whose district and province carry the same name — Muratpaşa,
    // Beylikdüzü, dozens of others — would otherwise print it twice.
    .filter((part, index, parts) => parts.indexOf(part) === index)
    .join(", ");

  return {
    kind: `${kindWord} ${typeLabel}`,
    price: context.price
      ? formatListingPrice(
          context.price.minorUnits,
          context.price.currencyCode,
          context.listingKind,
        )
      : "",
    place,
    specs: socialSpecs(context),
    agentName: context.agent.name,
    agentPhone: context.agent.phone ?? null,
    disclosure: context.disclosureBlock,
  };
}

/**
 * The source rectangle that fills a box without squashing anything.
 *
 * Centre crop: a listing photograph is framed on the room, so the middle is
 * the part worth keeping when a landscape frame has to become a square.
 */
export function coverRect(
  source: { width: number; height: number },
  box: { width: number; height: number },
): { sx: number; sy: number; sw: number; sh: number } {
  if (source.width <= 0 || source.height <= 0) {
    return { sx: 0, sy: 0, sw: 0, sh: 0 };
  }

  const scale = Math.max(box.width / source.width, box.height / source.height);
  // Rounded to whole pixels. The division leaves a ratio that should be 1000
  // sitting at 999.9999999999999, and a source rectangle a hair narrower than
  // the image samples a row of edge pixels that is not there.
  const sw = Math.min(source.width, Math.round(box.width / scale));
  const sh = Math.min(source.height, Math.round(box.height / scale));

  return {
    sx: Math.round((source.width - sw) / 2),
    sy: Math.round((source.height - sh) / 2),
    sw,
    sh,
  };
}

/**
 * Black or white, whichever can be read on this band.
 *
 * The band takes the agent's own primary colour, and a brand kit is allowed
 * to hold a pale one — the colour picker never asked what would be written
 * on top of it. White on #f2efe9 is not a design flaw, it is an unreadable
 * card.
 *
 * Decided by comparing the two contrast ratios rather than by cutting the
 * luminance in half, which is the mistake that looks right. The product's
 * own accent, #e0813f, sits at luminance 0.32 — "dark", by a 0.5 cut, so
 * white — and white on it is 2.9:1 while black is 7.2:1. The crossing point
 * is near 0.18, not 0.5, and no reading of the band would have caught it
 * because orange-on-white looks deliberate.
 */
export function readableInk(hex: string): "#ffffff" | "#111111" {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  // An unreadable colour is not a reason to guess: the caller's fallback
  // band is dark, so white is the answer that matches it.
  if (!match) return "#ffffff";

  const value = parseInt(match[1], 16);
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map(
    (channel) => {
      const unit = channel / 255;
      return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
    },
  );

  const luminance =
    0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];

  const againstWhite = 1.05 / (luminance + 0.05);
  const againstBlack = (luminance + 0.05) / 0.05;

  return againstBlack > againstWhite ? "#111111" : "#ffffff";
}

export function socialFileName(slug: string, format: SocialFormat): string {
  const safe = slug.replace(/[^a-zA-Z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
  return `${safe === "" ? "ilan" : safe}-${format}.png`;
}
