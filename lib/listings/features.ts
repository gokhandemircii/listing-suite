/**
 * Presentation for catalog entries.
 *
 * The catalog stores machine values — "heat_pump", "kwh" — because those are
 * what verification compares against (K2). Turning them into something an
 * agent reads happens here, in one place, so the form and the listing page
 * cannot disagree about what "split_system" is called.
 */

export type FeatureValueType = "none" | "number" | "enum";

export type CatalogFeature = {
  id: string;
  slug: string;
  label: string;
  category: string;
  valueType: FeatureValueType;
  valueUnit: string | null;
  valueOptions: readonly string[] | null;
};

export type SelectedFeature = {
  featureId: string;
  valueNumeric: number | null;
  valueOption: string | null;
};

export const FEATURE_CATEGORIES = [
  "interior",
  "exterior",
  "systems",
  "community",
] as const;

export type FeatureCategory = (typeof FEATURE_CATEGORIES)[number];

export const FEATURE_CATEGORY_LABELS: Readonly<Record<FeatureCategory, string>> = {
  interior: "Inside",
  exterior: "Outside",
  systems: "Systems and services",
  community: "Building and community",
};

export function isFeatureCategory(value: string): value is FeatureCategory {
  return (FEATURE_CATEGORIES as readonly string[]).includes(value);
}

/**
 * Units are short machine words in the catalog. Some read fine as they are,
 * some need capitals no algorithm would guess.
 */
const UNIT_LABELS: Readonly<Record<string, string>> = {
  car: "cars",
  space: "spaces",
  charger: "chargers",
  year: "year",
  kw: "kW",
  kwh: "kWh",
};

export function unitLabel(unit: string | null): string {
  if (!unit) return "";
  return UNIT_LABELS[unit] ?? unit;
}

/**
 * "heat_pump" reads as "Heat pump". Acronyms that would otherwise come out as
 * "Ev" or "Cctv" are listed rather than guessed at.
 */
const OPTION_LABELS: Readonly<Record<string, string>> = {
  none: "None",
  north_east: "North-east",
  south_east: "South-east",
  south_west: "South-west",
  north_west: "North-west",
};

export function humanizeOption(option: string): string {
  const known = OPTION_LABELS[option];
  if (known) return known;

  const words = option.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Catalog order is not meaningful; the form groups and the page reads. */
export function groupByCategory(
  features: readonly CatalogFeature[],
): { category: FeatureCategory; label: string; features: CatalogFeature[] }[] {
  return FEATURE_CATEGORIES.map((category) => ({
    category,
    label: FEATURE_CATEGORY_LABELS[category],
    features: features.filter((feature) => feature.category === category),
  })).filter((group) => group.features.length > 0);
}

/** How a chosen feature reads in a list: "Attached garage (2 cars)". */
export function describeSelection(
  feature: CatalogFeature,
  selection: SelectedFeature,
): string {
  if (feature.valueType === "number" && selection.valueNumeric !== null) {
    const unit = unitLabel(feature.valueUnit);
    return unit === ""
      ? `${feature.label} (${selection.valueNumeric})`
      : `${feature.label} (${selection.valueNumeric} ${unit})`;
  }

  if (feature.valueType === "enum" && selection.valueOption !== null) {
    return `${feature.label}: ${humanizeOption(selection.valueOption)}`;
  }

  return feature.label;
}
