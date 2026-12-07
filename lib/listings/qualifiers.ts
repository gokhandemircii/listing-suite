/**
 * Feature qualifiers: where a feature is, how far it goes, which way it faces.
 *
 * A listed feature says a thing exists. Anything copy adds to it — "arka
 * bahçe", "evin tamamında parke" — is a claim (standard version 2), and a
 * claim needs something recorded behind it. This is what gets recorded.
 *
 * One vocabulary, used by the form, the server action, the listing context,
 * the prompt and the verifier. The same option lists are check constraints in
 * migration 0017; ./qualifiers.test.ts reads that file and fails if the two
 * disagree.
 *
 * Pure module. No database, no model.
 */

import { TR_LETTERS, foldTr, hasStem } from "@/lib/text/turkish";

export const QUALIFIER_KINDS = ["extent", "position", "orientation"] as const;

export type QualifierKind = (typeof QUALIFIER_KINDS)[number];

export const QUALIFIER_OPTIONS: Readonly<Record<QualifierKind, readonly string[]>> = {
  extent: ["throughout", "partial"],
  position: ["front", "rear", "side", "wraparound"],
  orientation: [
    "north",
    "north_east",
    "east",
    "south_east",
    "south",
    "south_west",
    "west",
    "north_west",
  ],
};

/** What a listing records on one feature. A missing key means not recorded. */
export type Qualifiers = Partial<Record<QualifierKind, string>>;

export function isQualifierKind(value: string): value is QualifierKind {
  return (QUALIFIER_KINDS as readonly string[]).includes(value);
}

export function isQualifierOption(kind: QualifierKind, value: string): boolean {
  return QUALIFIER_OPTIONS[kind].includes(value);
}

/**
 * The qualifiers stored on a listing_features row. The check constraints
 * already hold the options; an unknown value here would mean the vocabulary
 * and the database drifted, and dropping it is the safe answer — a value
 * nothing can phrase is one nothing can verify.
 */
export function recordedQualifiers(row: {
  extent: string | null;
  position: string | null;
  orientation: string | null;
}): Qualifiers {
  const qualifiers: Qualifiers = {};
  for (const kind of QUALIFIER_KINDS) {
    const value = row[kind];
    if (value !== null && isQualifierOption(kind, value)) qualifiers[kind] = value;
  }
  return qualifiers;
}

/** Only the kinds the catalog knows, in a fixed order. */
export function toQualifierKinds(values: readonly string[] | null): QualifierKind[] {
  const known = new Set((values ?? []).filter(isQualifierKind));
  return QUALIFIER_KINDS.filter((kind) => known.has(kind));
}

// --- For the agent ---------------------------------------------------------------

export const QUALIFIER_KIND_LABELS: Readonly<Record<QualifierKind, string>> = {
  extent: "Kapsam",
  position: "Konum",
  orientation: "Cephe",
};

const OPTION_LABELS: Readonly<Record<string, string>> = {
  throughout: "Tamamında",
  partial: "Bazı odalarda",
  front: "Ön",
  rear: "Arka",
  side: "Yan",
  wraparound: "Çevresinde",
  north: "Kuzey",
  north_east: "Kuzeydoğu",
  east: "Doğu",
  south_east: "Güneydoğu",
  south: "Güney",
  south_west: "Güneybatı",
  west: "Batı",
  north_west: "Kuzeybatı",
};

export function qualifierOptionLabel(option: string): string {
  return OPTION_LABELS[option] ?? option;
}

// --- For the model -----------------------------------------------------------------

const POSITION_PHRASES: Readonly<Record<string, string>> = {
  front: "ön tarafta",
  rear: "arka tarafta",
  side: "yan tarafta",
  wraparound: "mülkün çevresinde",
};

/**
 * How a recorded qualifier is phrased in the property details a model reads.
 *
 * Turkish, and plain enough that a writer can lift it into a sentence without
 * paraphrasing — a paraphrase is how a recorded "arka tarafta" becomes an
 * unrecorded claim about where something is. The compass points are the same
 * words `qualifierOptionLabel` shows the agent, so the form, the facts a model
 * reads and the verifier all name a direction identically.
 */
export function qualifierPhrase(kind: QualifierKind, option: string): string {
  switch (kind) {
    case "extent":
      return option === "throughout" ? "tamamında" : "bazı odalarda";
    case "position":
      return POSITION_PHRASES[option] ?? option;
    case "orientation":
      return `${qualifierOptionLabel(option).toLocaleLowerCase("tr")} cepheli`;
  }
}

/** "arka tarafta, güney cepheli". Position, then orientation, then extent. */
export function describeQualifiers(qualifiers: Qualifiers | undefined): string {
  if (!qualifiers) return "";
  return (["position", "orientation", "extent"] as const)
    .flatMap((kind) => {
      const option = qualifiers[kind];
      return option ? [qualifierPhrase(kind, option)] : [];
    })
    .join(", ");
}

// --- For the verifier -------------------------------------------------------------

/**
 * The compass point a phrase names, or null.
 *
 * Turkish writes the intermediate points as one word — "kuzeydoğu", not "north
 * east" — but copy also hyphenates and spaces them, and the direction arrives
 * inflected ("güneye", "güneybatıya bakan"). Compound points are read before
 * single ones, so "kuzeydoğu" is never taken for "kuzey".
 */
function readOrientation(text: string): string | null {
  const folded = foldTr(text);

  const compound = folded.match(
    new RegExp(
      `(?<![${TR_LETTERS}])(kuzey|guney)[\\s-]?(dogu|bati)(?:${ORIENTATION_TAIL})(?![${TR_LETTERS}])`,
    ),
  );
  if (compound?.[1] && compound[2]) {
    return `${COMPASS_SLUG[compound[1]]}_${COMPASS_SLUG[compound[2]]}`;
  }

  for (const [word, slug] of Object.entries(COMPASS_SLUG)) {
    if (hasStem(folded, [word])) return slug;
  }
  return null;
}

/** Endings a direction takes before the verifier sees it. */
const ORIENTATION_TAIL = "[ysnldrai]*";

const COMPASS_SLUG: Readonly<Record<string, string>> = {
  kuzey: "north",
  guney: "south",
  dogu: "east",
  bati: "west",
};

function readPosition(text: string): string | null {
  const folded = foldTr(text);
  // Wrap-around first: something that wraps around the front is a wraparound,
  // not a front.
  if (hasStem(folded, ["cevre", "cevresi", "etraf", "cepecevre", "saran", "saracak"])) {
    return "wraparound";
  }
  if (hasStem(folded, ["arka", "geri", "arkasi"])) return "rear";
  // "Ön" bare is also the number ten once the diacritics are folded away
  // ("on metre"), so the front is read from an inflected form or from the noun
  // it qualifies. A direction mistaken for a quantity is a finding against
  // copy that said nothing wrong.
  if (
    hasStem(folded, ["onde", "onunde", "onu", "oncephe"]) ||
    /(?<![a-z0-9])on\s+(?:taraf|bahce|cephe|kisim|avlu|yuz|kapi|balkon|teras|giris)/.test(folded)
  ) {
    return "front";
  }
  if (hasStem(folded, ["yan", "yani", "yanal"])) return "side";
  return null;
}

function readExtent(text: string): string | null {
  const folded = foldTr(text);
  // Partial first: "bazı odalarda" contains "odalarda", and so does the
  // phrase that means every room.
  if (
    hasStem(folded, ["bazi", "kismen", "kismi", "birkac", "secili"]) ||
    /bir kism/.test(folded) ||
    /(?:bazi|birkac|secili|kimi)\s+oda/.test(folded)
  ) {
    return "partial";
  }
  if (
    hasStem(folded, ["tamami", "komple", "butun"]) ||
    /(?:her|tum|butun)\s+(?:oda|mekan|kat|yuzey|alan|ev|daire|yer)/.test(folded) ||
    /bastan sona/.test(folded)
  ) {
    return "throughout";
  }
  return null;
}

/**
 * The option a piece of copy asserts, read deterministically. Null means the
 * words do not say anything this vocabulary can check — which the verifier
 * treats as unsupported, never as a pass.
 */
export function readQualifier(kind: QualifierKind, text: string): string | null {
  switch (kind) {
    case "extent":
      return readExtent(text);
    case "position":
      return readPosition(text);
    case "orientation":
      return readOrientation(text);
  }
}

// --- From the form -----------------------------------------------------------------

/**
 * Reads the qualifiers posted for one feature. Only the kinds the catalog
 * allows for it are looked at, so a field added by hand for another kind is
 * never read. An empty select means "not recorded".
 */
export function readQualifierInputs(
  get: (name: string) => string | null,
  featureId: string,
  allowed: readonly QualifierKind[],
): { qualifiers: Qualifiers; invalid: QualifierKind[] } {
  const qualifiers: Qualifiers = {};
  const invalid: QualifierKind[] = [];

  for (const kind of allowed) {
    const raw = (get(`feature_${featureId}_${kind}`) ?? "").trim();
    if (raw === "") continue;
    if (isQualifierOption(kind, raw)) qualifiers[kind] = raw;
    else invalid.push(kind);
  }

  return { qualifiers, invalid };
}
