/**
 * Presentation for catalog entries.
 *
 * The catalog stores machine values — "heat_pump", "kwh" — because those are
 * what verification compares against (K2). Turning them into something an
 * agent reads happens here, in one place, so the form and the listing page
 * cannot disagree about what "split_system" is called.
 */

import { foldTr } from "@/lib/text/turkish";

import {
  describeQualifiers,
  type QualifierKind,
  type Qualifiers,
} from "./qualifiers";

export type FeatureValueType = "none" | "number" | "enum";

export type CatalogFeature = {
  id: string;
  slug: string;
  label: string;
  category: string;
  valueType: FeatureValueType;
  valueUnit: string | null;
  valueOptions: readonly string[] | null;
  /** Optional details the agent may record on it: where, how far, which way. */
  qualifiers: readonly QualifierKind[];
};

export type SelectedFeature = {
  featureId: string;
  valueNumeric: number | null;
  valueOption: string | null;
  qualifiers: Qualifiers;
};

export const FEATURE_CATEGORIES = [
  "interior",
  "exterior",
  "systems",
  "community",
] as const;

export type FeatureCategory = (typeof FEATURE_CATEGORIES)[number];

export const FEATURE_CATEGORY_LABELS: Readonly<Record<FeatureCategory, string>> = {
  interior: "İç mekân",
  exterior: "Dış mekân",
  systems: "Tesisat ve sistemler",
  community: "Bina ve çevre",
};

export function isFeatureCategory(value: string): value is FeatureCategory {
  return (FEATURE_CATEGORIES as readonly string[]).includes(value);
}

/**
 * Units are short machine words in the catalog. Some read fine as they are,
 * some need capitals no algorithm would guess.
 */
const UNIT_LABELS: Readonly<Record<string, string>> = {
  car: "araçlık",
  space: "adet",
  charger: "şarj ünitesi",
  year: "yıl",
  floor: "kat",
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
  none: "Yok",

  // heating_type
  gas: "Doğalgaz",
  electric: "Elektrik",
  oil: "Fuel oil",
  heat_pump: "Isı pompası",
  district: "Merkezi sistem",
  wood: "Odun/katı yakıt",
  solar_thermal: "Güneş enerjisi",

  // cooling_type
  central: "Merkezi",
  ducted: "Kanallı",
  split_system: "Split klima",
  evaporative: "Evaporatif",

  // glazing
  single: "Tek cam",
  double: "Çift cam",
  triple: "Üç cam",

  // water_supply and drainage. "mains" is the municipal network in both.
  mains: "Şebeke",
  well: "Kuyu",
  tank: "Depo",
  septic_tank: "Fosseptik",
  treatment_plant: "Arıtma tesisi",

  // furnishing. "unfurnished" is "Boş", which is what a Turkish listing
  // writes; "Mobilyasız" is a translation nobody uses.
  furnished: "Eşyalı",
  part_furnished: "Yarı eşyalı",
  unfurnished: "Boş",

  // aspect
  north: "Kuzey",
  north_east: "Kuzeydoğu",
  east: "Doğu",
  south_east: "Güneydoğu",
  south: "Güney",
  south_west: "Güneybatı",
  west: "Batı",
  north_west: "Kuzeybatı",
};

export function humanizeOption(option: string): string {
  const known = OPTION_LABELS[option];
  if (known) return known;

  // toLocaleUpperCase("tr"), not toUpperCase: the default rule turns "i" into
  // "I" where Turkish needs "İ", so an unmapped option starting with i would
  // come out misspelled (section 8).
  const words = option.replace(/_/g, " ");
  return words.charAt(0).toLocaleUpperCase("tr") + words.slice(1);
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

/**
 * Whether a feature answers what the agent typed into the catalogue's search
 * box. 118 features over four collapsed groups is a long way from "asansör"
 * to the checkbox that says it.
 *
 * The slug is searched alongside the label, so the English name still finds
 * the row: it is what the catalogue, the verifier and every migration call
 * this feature, and an agent who has seen it anywhere has seen that word.
 *
 * Every word has to match, folded, so "kapalı garaj" does not also return
 * every balcony that happens to be enclosed.
 */
export function featureMatchesQuery(
  feature: CatalogFeature,
  query: string,
): boolean {
  const words = foldTr(query).split(" ").filter(Boolean);
  if (words.length === 0) return true;

  const text = foldTr(`${feature.label} ${feature.slug.replace(/_/g, " ")}`);
  return words.every((word) => text.includes(word));
}

/**
 * How a chosen feature reads in a list: "Kapalı garaj (2 araçlık)",
 * "Özel bahçe (arka tarafta, güney cepheli)".
 */
export function describeSelection(
  feature: CatalogFeature,
  selection: SelectedFeature,
): string {
  const where = describeQualifiers(selection.qualifiers);

  if (feature.valueType === "number" && selection.valueNumeric !== null) {
    const unit = unitLabel(feature.valueUnit);
    const amount = unit === "" ? `${selection.valueNumeric}` : `${selection.valueNumeric} ${unit}`;
    return where === ""
      ? `${feature.label} (${amount})`
      : `${feature.label} (${amount}; ${where})`;
  }

  if (feature.valueType === "enum" && selection.valueOption !== null) {
    const base = `${feature.label}: ${humanizeOption(selection.valueOption)}`;
    return where === "" ? base : `${base} (${where})`;
  }

  return where === "" ? feature.label : `${feature.label} (${where})`;
}
