/**
 * What to fill in next, and why it would change the writing.
 *
 * Section 6.4 expects the rare path — a blocking finding that survives two
 * repair rounds — to stay under 1%. When it fires, the cause is usually not
 * the standard and not the model: it is a listing with four facts on it. A
 * writer given nothing to say pads, and padding is what `unverified_claim`
 * catches.
 *
 * So this is a prompt to the agent, not a score. A score invites an agent to
 * fill boxes to move a number; a short ordered list of what is missing, with
 * the reason attached, invites them to record what they already know.
 *
 * No model is called and nothing is stored. Pure module.
 */

export type CompletenessInput = {
  /** How many catalog features the agent ticked. */
  featureCount: number;
  photoCount: number;
  /** K5: the one photograph the portal set leads with. */
  hasFrontExterior: boolean;
  /** How many of them carry a room label — the only thing a reel can use. */
  labelledPhotoCount: number;
  hasArea: boolean;
  hasPrice: boolean;
  hasYearBuilt: boolean;
  /** Beds, rooms, or both — the shape a Turkish listing leads with. */
  hasRoomCounts: boolean;
};

export type Suggestion = {
  /** Stable key, for tests and for a link target later. */
  key: string;
  /** What to add, as the agent would say it. */
  label: string;
  /** Why it changes the text. One sentence, concrete. */
  why: string;
};

/**
 * Below this, a description has nothing to work with. It is not a target:
 * five recorded features is a thin listing that still writes, and the point
 * of the line is to catch the ones with one or two.
 */
const THIN_FEATURE_COUNT = 5;

/**
 * At most this many are shown. A list of nine things to do is a list nobody
 * starts; the top three are the ones that change the output most.
 */
export const MAX_SUGGESTIONS = 3;

/**
 * Ordered by how much the missing thing changes what can be written, not by
 * how easy it is to supply. Area and the room counts come first because they
 * are in the opening sentence of almost every output; the year comes last
 * because plenty of good listings never state one.
 */
export function completenessSuggestions(
  input: CompletenessInput,
): Suggestion[] {
  const all: Suggestion[] = [];

  if (!input.hasRoomCounts) {
    all.push({
      key: "rooms",
      label: "Oda sayısı",
      why: "Neredeyse her metnin ilk cümlesi oda sayısıyla kurulur.",
    });
  }

  if (!input.hasArea) {
    all.push({
      key: "area",
      label: "Alan",
      why: "Alıcının ilk sorduğu sayı. Girilmezse hiçbir metinde geçmez.",
    });
  }

  if (input.featureCount < THIN_FEATURE_COUNT) {
    all.push({
      key: "features",
      label: "Özellikler",
      why:
        "Metin yalnızca işaretlediklerinizden yazılır. Liste kısaldıkça " +
        "cümleler genelleşir.",
    });
  }

  if (!input.hasPrice) {
    all.push({
      key: "price",
      label: "Fiyat",
      why: "Fiyatsız bir ilan metni, portalda fiyatı olan ilanların yanında durur.",
    });
  }

  if (input.photoCount === 0) {
    all.push({
      key: "photos",
      label: "Fotoğraf",
      why: "Fotoğraf olmadan broşür de, portal seti de, mülk sayfası da boş kalır.",
    });
  } else if (!input.hasFrontExterior) {
    // K5: the portal set leads with it, and there is no sensible fallback.
    all.push({
      key: "front_exterior",
      label: "Ön cephe fotoğrafı",
      why: "Portal seti bu fotoğrafla başlar; işaretlenmezse sıralama rastgele kalır.",
    });
  } else if (input.labelledPhotoCount === 0) {
    all.push({
      key: "photo_labels",
      label: "Fotoğraf etiketleri",
      why: "Reels senaryosu hangi odanın çekildiğini yalnız bu etiketlerden bilir.",
    });
  }

  if (!input.hasYearBuilt) {
    all.push({
      key: "year_built",
      label: "Yapım yılı",
      why: "Binanın yaşı, alıcının metinde aradığı birkaç şeyden biri.",
    });
  }

  return all.slice(0, MAX_SUGGESTIONS);
}
