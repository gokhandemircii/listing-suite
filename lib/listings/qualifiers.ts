/**
 * Feature qualifiers: where a feature is, how far it goes, which way it faces.
 *
 * A listed feature says a thing exists. Anything copy adds to it — "a garden
 * to the rear", "hardwood floors throughout" — is a claim (standard version 2),
 * and a claim needs something recorded behind it. This is what gets recorded.
 *
 * One vocabulary, used by the form, the server action, the listing context,
 * the prompt and the verifier. The same option lists are check constraints in
 * migration 0017; ./qualifiers.test.ts reads that file and fails if the two
 * disagree.
 *
 * Pure module. No database, no model.
 */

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
  extent: "Coverage",
  position: "Position",
  orientation: "Faces",
};

const OPTION_LABELS: Readonly<Record<string, string>> = {
  throughout: "Throughout",
  partial: "Some rooms",
  front: "Front",
  rear: "Rear",
  side: "Side",
  wraparound: "Wraps around",
  north: "North",
  north_east: "North-east",
  east: "East",
  south_east: "South-east",
  south: "South",
  south_west: "South-west",
  west: "West",
  north_west: "North-west",
};

export function qualifierOptionLabel(option: string): string {
  return OPTION_LABELS[option] ?? option;
}

// --- For the model -----------------------------------------------------------------

function compassWords(option: string): string {
  return option.replace(/_/g, "-");
}

/**
 * How a recorded qualifier is phrased in the property details a model reads.
 * Plain English a writer can reuse, so the copy has no reason to paraphrase
 * its way into a different claim.
 */
export function qualifierPhrase(kind: QualifierKind, option: string): string {
  switch (kind) {
    case "extent":
      return option === "throughout" ? "throughout" : "in some rooms";
    case "position":
      if (option === "wraparound") return "wrapping around the property";
      return `at the ${option}`;
    case "orientation":
      return `facing ${compassWords(option)}`;
  }
}

/** "at the rear, facing south". Position, then orientation, then extent. */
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

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The compass point a phrase names, or null. "South-west", "southwest",
 * "south west" and "south-west facing" are the same point; "south-westerly" is
 * too. Two-word points are read before one-word points, so "north-east" is
 * never taken for "north".
 */
function readOrientation(text: string): string | null {
  const lowered = normalize(text);
  const compound = lowered.match(/\b(north|south)[\s-]?(east|west)(erly)?\b/);
  if (compound?.[1] && compound[2]) return `${compound[1]}_${compound[2]}`;

  const single = lowered.match(/\b(north|south|east|west)(erly|ward|wards)?\b/);
  return single?.[1] ?? null;
}

function readPosition(text: string): string | null {
  const lowered = normalize(text);
  // Wrap-around first: "wraps around the front" is a wraparound, not a front.
  if (/wrap|all around|around the (house|home|property|building)|surround/.test(lowered)) {
    return "wraparound";
  }
  if (/\b(rear|back|behind)\b/.test(lowered)) return "rear";
  if (/\bfront\b/.test(lowered)) return "front";
  if (/\bside\b/.test(lowered)) return "side";
  return null;
}

function readExtent(text: string): string | null {
  const lowered = normalize(text);
  if (
    /\bsome (of the )?rooms\b|\bparts? of\b|\bpartial(ly)?\b|\bin places\b|\bselected rooms\b|\bseveral rooms\b/.test(
      lowered,
    )
  ) {
    return "partial";
  }
  if (
    /throughout|every room|all (the )?rooms|whole[- ](house|home|property|flat|apartment)|wall[- ]to[- ]wall|run(s|ning)? (through|the length)|all over/.test(
      lowered,
    )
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
