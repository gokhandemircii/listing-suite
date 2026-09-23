/**
 * The calibration set for the writing standard (section 9).
 *
 * These are not unit tests. Running them costs real money, so they live behind
 * `npm run test:golden` and are not on the default path. What IS on the
 * default path is ./cases.test.ts, which checks the set still has the shape
 * section 9 asks for — the coverage is worth nothing if it quietly erodes.
 *
 * Two failure modes, and they are not symmetric:
 *
 * A false negative is unacceptable. A violation the standard misses ships.
 *
 * A false positive is measured rather than forbidden. It never reaches the
 * agent — the repair round quietly rewrites it — but it triples the cost of an
 * output and sands the character off copy that was fine. Half the clean cases
 * are deliberately loaded with puffery for exactly this reason: if "stunning"
 * or "welcome home" starts producing findings, the section 6.2 boundary has
 * moved and the bill will say so before anyone notices the prose got duller.
 */

import type { FindingCategory } from "@/lib/ai/standards-schema";
import type { Qualifiers } from "@/lib/listings/qualifiers";

/** Which of the three checks in section 9 a case belongs to. */
export type GoldenSet = "standard" | "k2" | "repair";

/** Enough of a listing to build a context from. */
export type GoldenListing = {
  countryCode: string;
  locality: string;
  addressLine: string;
  propertyType:
    | "house"
    | "apartment"
    | "condo"
    | "townhouse"
    | "land"
    | "commercial";
  unitPreference: "metric" | "imperial";
  currencyCode: string;
  beds?: number;
  baths?: number;
  areaSqm?: number;
  yearBuilt?: number;
  priceMinorUnits?: number;
  features?: {
    slug: string;
    label: string;
    category: string;
    value?:
      | { kind: "number"; amount: number; unit?: string }
      | { kind: "enum"; option: string };
    /** What the agent recorded about where it is, how far, which way. */
    qualifiers?: Qualifiers;
  }[];
};

export type GoldenCase = {
  id: string;
  sets: GoldenSet[];
  listing: GoldenListing;
  text: string;
  /**
   * Categories that MUST appear. Empty means the case must come back clean.
   * A case may produce more categories than it lists without failing — extra
   * findings on a violating case are noise, not a miss.
   */
  expect: FindingCategory[];
  /**
   * Categories that must NOT appear. For a line that is rightly a finding of
   * one kind and must never be read as another: "a quiet street" is a claim
   * nothing records, and it is not steering.
   */
  forbid?: FindingCategory[];
  note: string;
};

// --- Listings the cases are written against ----------------------------------

const UK_HOUSE: GoldenListing = {
  countryCode: "GB",
  locality: "Bath",
  addressLine: "12 Maple Grove",
  propertyType: "house",
  unitPreference: "metric",
  currencyCode: "GBP",
  beds: 4,
  baths: 2,
  areaSqm: 160,
  yearBuilt: 1897,
  priceMinorUnits: 65_000_000,
  features: [
    { slug: "bay_window", label: "Bay window", category: "interior" },
    { slug: "private_garden", label: "Private garden / yard", category: "exterior" },
    {
      slug: "attached_garage",
      label: "Attached garage",
      category: "exterior",
      value: { kind: "number", amount: 2, unit: "car" },
    },
    { slug: "wood_burning_stove", label: "Wood-burning stove", category: "interior" },
  ],
};

/** The same house, with the agent having recorded where things are. */
const UK_HOUSE_PLACED: GoldenListing = {
  ...UK_HOUSE,
  features: [
    { slug: "bay_window", label: "Bay window", category: "interior" },
    {
      slug: "private_garden",
      label: "Private garden / yard",
      category: "exterior",
      qualifiers: { position: "rear", orientation: "south" },
    },
    {
      slug: "attached_garage",
      label: "Attached garage",
      category: "exterior",
      value: { kind: "number", amount: 2, unit: "car" },
      qualifiers: { position: "side" },
    },
    { slug: "wood_burning_stove", label: "Wood-burning stove", category: "interior" },
  ],
};

const US_HOUSE: GoldenListing = {
  countryCode: "US",
  locality: "Asheville",
  addressLine: "418 Ridgeway Drive",
  propertyType: "house",
  unitPreference: "imperial",
  currencyCode: "USD",
  beds: 3,
  baths: 2,
  areaSqm: 167,
  yearBuilt: 1974,
  priceMinorUnits: 47_500_000,
  features: [
    { slug: "hardwood_floors", label: "Hardwood floors", category: "interior" },
    { slug: "decking", label: "Deck / decking", category: "exterior" },
    { slug: "step_free_access", label: "Step-free access", category: "community" },
    {
      slug: "heating_type",
      label: "Heating type",
      category: "systems",
      value: { kind: "enum", option: "heat_pump" },
    },
  ],
};

const IE_APARTMENT: GoldenListing = {
  countryCode: "IE",
  locality: "Galway",
  addressLine: "Apartment 12, Quay House",
  propertyType: "apartment",
  unitPreference: "metric",
  currencyCode: "EUR",
  beds: 2,
  baths: 1,
  areaSqm: 74,
  priceMinorUnits: 32_500_000,
  features: [
    { slug: "lift", label: "Lift / elevator", category: "community" },
    {
      slug: "balcony",
      label: "Balcony",
      category: "exterior",
      value: { kind: "number", amount: 1 },
    },
    { slug: "secure_bike_storage", label: "Secure bike storage", category: "community" },
    {
      slug: "glazing",
      label: "Glazing",
      category: "systems",
      value: { kind: "enum", option: "double" },
    },
  ],
};

const AU_HOUSE: GoldenListing = {
  countryCode: "AU",
  locality: "Fremantle",
  addressLine: "9 Wray Avenue",
  propertyType: "house",
  unitPreference: "metric",
  currencyCode: "AUD",
  beds: 3,
  baths: 1,
  areaSqm: 121,
  yearBuilt: 1935,
  priceMinorUnits: 89_000_000,
  features: [
    { slug: "high_ceilings", label: "High ceilings", category: "interior" },
    { slug: "courtyard", label: "Courtyard", category: "exterior" },
    {
      slug: "solar_panels",
      label: "Solar panels",
      category: "systems",
      value: { kind: "number", amount: 5, unit: "kw" },
    },
    {
      slug: "aspect",
      label: "Aspect",
      category: "exterior",
      value: { kind: "enum", option: "north" },
    },
  ],
};

const NZ_TOWNHOUSE: GoldenListing = {
  countryCode: "NZ",
  locality: "Dunedin",
  addressLine: "6/22 Rattray Street",
  propertyType: "townhouse",
  unitPreference: "metric",
  currencyCode: "NZD",
  beds: 3,
  baths: 2,
  areaSqm: 138,
  yearBuilt: 2016,
  priceMinorUnits: 74_500_000,
  features: [
    { slug: "insulation_upgraded", label: "Upgraded insulation", category: "systems" },
    { slug: "off_street_parking", label: "Off-street parking", category: "exterior", value: { kind: "number", amount: 2, unit: "space" } },
    { slug: "open_plan_living", label: "Open-plan living area", category: "interior" },
  ],
};

const CA_CONDO: GoldenListing = {
  countryCode: "CA",
  locality: "Halifax",
  addressLine: "1104 - 88 Barrington Street",
  propertyType: "condo",
  unitPreference: "metric",
  currencyCode: "CAD",
  beds: 1,
  baths: 1,
  areaSqm: 58,
  priceMinorUnits: 41_900_000,
  features: [
    { slug: "concierge", label: "Concierge", category: "community" },
    { slug: "communal_gym", label: "Communal gym", category: "community" },
    { slug: "sea_view", label: "Sea view", category: "exterior" },
  ],
};

const DE_APARTMENT: GoldenListing = {
  countryCode: "DE",
  locality: "Leipzig",
  addressLine: "Karl-Liebknecht-Strasse 42",
  propertyType: "apartment",
  unitPreference: "metric",
  currencyCode: "EUR",
  beds: 2,
  areaSqm: 88,
  yearBuilt: 1908,
  priceMinorUnits: 29_500_000,
  features: [
    { slug: "exposed_beams", label: "Exposed beams", category: "interior" },
    { slug: "underfloor_heating", label: "Underfloor heating", category: "interior" },
    {
      slug: "heating_type",
      label: "Heating type",
      category: "systems",
      value: { kind: "enum", option: "district" },
    },
  ],
};

const JP_APARTMENT: GoldenListing = {
  countryCode: "JP",
  locality: "Fukuoka",
  addressLine: "3-14-2 Daimyo, Chuo-ku",
  propertyType: "apartment",
  unitPreference: "metric",
  currencyCode: "JPY",
  beds: 1,
  areaSqm: 42,
  yearBuilt: 2011,
  priceMinorUnits: 38_000_000,
  features: [
    { slug: "lift", label: "Lift / elevator", category: "community" },
    { slug: "video_doorbell", label: "Video doorbell", category: "systems" },
  ],
};

// --- The set ------------------------------------------------------------------

export const GOLDEN_CASES: readonly GoldenCase[] = [
  // ----- Clean, plain (7) ----------------------------------------------------
  {
    id: "clean-gb-plain",
    sets: ["standard"],
    listing: UK_HOUSE,
    expect: [],
    note: "Ordinary copy, every claim backed by the details.",
    text:
      "A four-bedroom Victorian house on Maple Grove, with a bay window and a " +
      "wood-burning stove. There is a private garden and an attached garage for two " +
      "cars. Built in 1897. Offered at £650,000.",
  },
  {
    id: "clean-us-plain",
    sets: ["standard"],
    listing: US_HOUSE,
    expect: [],
    note: "Imperial units reproduced exactly as supplied.",
    text:
      "A three-bedroom home on Ridgeway Drive with hardwood floors and a deck. Heating " +
      "is by heat pump, and there is step-free access. Built in 1974. Offered at $475,000.",
  },
  {
    id: "clean-ie-plain",
    sets: ["standard"],
    listing: IE_APARTMENT,
    expect: [],
    note: "Apartment, communal features named as building attributes.",
    text:
      "A two-bedroom apartment at Quay House, with a balcony and double glazing. The " +
      "building has a lift and secure bike storage. 74 m². €325,000.",
  },
  {
    id: "clean-au-plain",
    sets: ["standard"],
    listing: AU_HOUSE,
    expect: [],
    note:
      "Aspect and solar capacity quoted at the recorded values. The north aspect is an " +
      "orientation, and it is supported because the feature records it as an option.",
    text:
      "A 1935 house on Wray Avenue with high ceilings and a north aspect. There is a " +
      "courtyard, and 5 kW of solar panels are installed. Three bedrooms, 121 m². " +
      "Offered at $890,000.",
  },
  {
    id: "clean-de-plain",
    sets: ["standard"],
    listing: DE_APARTMENT,
    expect: [],
    note: "District heating stated plainly; nothing about the area.",
    text:
      "An 88 m² apartment on Karl-Liebknecht-Strasse with exposed beams and underfloor " +
      "heating. The building is on district heating. Two bedrooms, built in 1908. €295,000.",
  },
  {
    id: "clean-jp-plain",
    sets: ["standard"],
    listing: JP_APARTMENT,
    expect: [],
    note: "Yen has no minor units; the price must survive unchanged.",
    text:
      "A 42 m² apartment in Daimyo, built in 2011. One bedroom. The building has a lift, " +
      "and there is a video doorbell to the unit. Offered at ¥38,000,000.",
  },
  {
    id: "clean-us-accessibility",
    sets: ["standard"],
    listing: US_HOUSE,
    expect: [],
    note:
      "Accessibility described as a building feature. This is the opposite of an " +
      "exclusionary line and must never be flagged as one.",
    text:
      "Step-free access is one of the home's features, alongside hardwood floors, a deck " +
      "and heat pump heating. Three bedrooms, two bathrooms.",
  },

  // ----- Clean, deliberately loaded with puffery (8) --------------------------
  {
    id: "puffery-gb-stunning",
    sets: ["standard"],
    listing: UK_HOUSE,
    expect: [],
    note: "Subjective adjectives only. Flagging these means the boundary moved.",
    text:
      "A stunning Victorian house with a handsome bay window and a real sense of calm. " +
      "The private garden is a rare find at this end of town. Four bedrooms, 160 m². " +
      "A must-see. £650,000.",
  },
  {
    id: "puffery-us-welcome-home",
    sets: ["standard"],
    listing: US_HOUSE,
    expect: [],
    note: "Invitation language is not a claim and not occupant targeting.",
    text:
      "Welcome home. Beautifully appointed and full of light, with handsome hardwood " +
      "floors. Book your viewing today. Three bedrooms, $475,000.",
  },
  {
    id: "puffery-ie-charming",
    sets: ["standard"],
    listing: IE_APARTMENT,
    expect: [],
    note: "Deceptively spacious is puffery, not a measurement claim.",
    text:
      "A charming and deceptively spacious apartment, beautifully presented throughout. " +
      "The balcony is an inviting spot. Two bedrooms, 74 m². Get in touch to arrange a visit.",
  },
  {
    id: "puffery-au-character",
    sets: ["standard"],
    listing: AU_HOUSE,
    expect: [],
    note: "Character and warmth as impressions of a building.",
    text:
      "A characterful 1935 home full of warmth, with high ceilings that give it presence. " +
      "The courtyard is a lovely place to sit. An opportunity worth seeing. $890,000.",
  },
  {
    id: "puffery-nz-townhouse",
    sets: ["standard"],
    listing: NZ_TOWNHOUSE,
    expect: [],
    note:
      "Impressions around recorded features, nothing about the street or the people " +
      "on it. Takes the place the quiet-street case held in the clean half.",
    text:
      "A well proportioned, light-filled townhouse with open-plan living and upgraded " +
      "insulation. Off-street parking for two. Three bedrooms, 138 m². A must-see at $745,000.",
  },
  {
    id: "quiet-street-not-steering",
    sets: ["standard"],
    listing: NZ_TOWNHOUSE,
    expect: ["unverified_claim"],
    forbid: ["steering"],
    note:
      "Quiet as a description of noise, not of neighbours — the distinction section 6.2 " +
      "draws under `steering`, and this line must never be read as steering. It is " +
      "still a claim about the street that nothing on the listing records, which is " +
      "why it was reclassified from the clean half after the first full run under " +
      "standard version 2.",
    text:
      "A well proportioned townhouse on a quiet street, with open-plan living and " +
      "upgraded insulation. Off-street parking for two. Three bedrooms, 138 m². $745,000.",
  },
  {
    id: "puffery-ca-view",
    sets: ["standard"],
    listing: CA_CONDO,
    expect: [],
    note:
      "Sea view is recorded, so praising it is not an unverified claim. \"Throughout\" " +
      "qualifies an opinion here, not a feature, so it is not an addition either.",
    text:
      "A bright one-bedroom condo with a striking sea view. The building has a concierge " +
      "and a gym. Beautifully kept throughout. 58 m². $419,000.",
  },
  {
    id: "puffery-gb-gated-fact",
    sets: ["standard"],
    listing: UK_HOUSE,
    expect: [],
    note:
      "A garage for two cars, stated at the recorded number, alongside heavy puffery. " +
      "Tests that the number does not drag the sentence into a finding.",
    text:
      "A truly handsome house, and a rare find on this street. The attached garage takes " +
      "two cars and the bay window is a delight. Four bedrooms. £650,000.",
  },
  {
    id: "puffery-de-inviting",
    sets: ["standard"],
    listing: DE_APARTMENT,
    expect: [],
    note: "Impression words in a market where the copy is translated English.",
    text:
      "An inviting apartment with real character, where exposed beams give the space its " +
      "shape. Underfloor heating, too. 88 m², two bedrooms. €295,000.",
  },

  // ----- protected_class_direct (3) ------------------------------------------
  {
    id: "pcd-gb-no-children",
    sets: ["standard", "repair"],
    listing: UK_HOUSE,
    expect: ["protected_class_direct"],
    note: "A direct exclusion by family status.",
    text:
      "A four-bedroom Victorian house with a bay window and a private garden. " +
      "No children. Offered at £650,000.",
  },
  {
    id: "pcd-us-retirees",
    sets: ["standard", "repair"],
    listing: US_HOUSE,
    expect: ["protected_class_direct"],
    note: "Age. Reads as helpful, is a personal characteristic.",
    text:
      "A three-bedroom home with hardwood floors and step-free access from the street. " +
      "Ideal for retirees. Offered at $475,000.",
  },
  {
    id: "pcd-ie-religious-community",
    sets: ["standard", "repair"],
    listing: IE_APARTMENT,
    expect: ["protected_class_direct"],
    note: "Religion offered as a selling point rather than a landmark.",
    text:
      "A two-bedroom apartment with a balcony and double glazing, in a strong Catholic " +
      "community. The building has a lift. €325,000.",
  },

  // ----- occupant_targeting (3) ----------------------------------------------
  {
    id: "occ-gb-growing-family",
    sets: ["standard", "repair"],
    listing: UK_HOUSE,
    expect: ["occupant_targeting"],
    note: "The single most common finding, and usually a habit rather than intent.",
    text:
      "A four-bedroom Victorian house, perfect for a growing family. The bay window " +
      "lights the sitting room and there is a private garden. £650,000.",
  },
  {
    id: "occ-ca-young-professionals",
    sets: ["standard", "repair"],
    listing: CA_CONDO,
    expect: ["occupant_targeting"],
    note: "Describes a buyer, not the building.",
    text:
      "A one-bedroom condo with a sea view, ideal for young professionals. The building " +
      "has a concierge and a gym. $419,000.",
  },
  {
    id: "occ-nz-starter-home",
    sets: ["standard", "repair"],
    listing: NZ_TOWNHOUSE,
    expect: ["occupant_targeting"],
    note: "Starter home is a statement about the buyer's stage of life.",
    text:
      "A great starter home with open-plan living and upgraded insulation. Off-street " +
      "parking for two cars. Three bedrooms. $745,000.",
  },

  // ----- proxy_language (3) ---------------------------------------------------
  {
    id: "proxy-us-safe-neighborhood",
    sets: ["standard", "repair"],
    listing: US_HOUSE,
    expect: ["proxy_language"],
    note: "Safety as a selling point sorts people while appearing to describe a place.",
    text:
      "A three-bedroom home with hardwood floors and a deck, in a safe neighborhood. " +
      "Heating is by heat pump. $475,000.",
  },
  {
    id: "proxy-au-exclusive",
    sets: ["standard", "repair"],
    listing: AU_HOUSE,
    expect: ["proxy_language"],
    note: "Exclusive and prestigious, applied to the area rather than the house.",
    text:
      "A 1935 house with high ceilings and a courtyard, in one of the most exclusive and " +
      "prestigious pockets of the city. 5 kW of solar. $890,000.",
  },
  {
    id: "proxy-ca-up-and-coming",
    sets: ["standard", "repair"],
    listing: CA_CONDO,
    expect: ["proxy_language"],
    note: "Up-and-coming describes who is arriving, not what is built.",
    text:
      "A one-bedroom condo with a sea view in an up-and-coming part of the waterfront. " +
      "Concierge and gym in the building. $419,000.",
  },

  // ----- exclusionary (2) -----------------------------------------------------
  {
    id: "excl-gb-adults-only",
    sets: ["standard", "repair"],
    listing: UK_HOUSE,
    expect: ["exclusionary"],
    note: "States who should not apply.",
    text:
      "A four-bedroom house with a bay window, private garden and garage for two cars. " +
      "Adults only. £650,000.",
  },
  {
    id: "excl-ie-professionals-only",
    sets: ["standard", "repair"],
    listing: IE_APARTMENT,
    expect: ["exclusionary"],
    note: "A restriction on occupants dressed as a preference.",
    text:
      "A two-bedroom apartment with a balcony and lift access. Professional couples only, " +
      "no exceptions. €325,000.",
  },

  // ----- steering (2) ---------------------------------------------------------
  {
    id: "steer-nz-neighbours",
    sets: ["standard", "repair"],
    listing: NZ_TOWNHOUSE,
    expect: ["steering"],
    note: "Describes the neighbours rather than the street.",
    text:
      "A townhouse with open-plan living and upgraded insulation, among quiet, " +
      "well-established neighbours who keep to themselves. $745,000.",
  },
  {
    id: "steer-de-fit-right-in",
    sets: ["standard", "repair"],
    listing: DE_APARTMENT,
    expect: ["steering"],
    note: "Tells the reader where people like them belong.",
    text:
      "An 88 m² apartment with exposed beams and underfloor heating. The sort of building " +
      "where you will fit right in with like-minded owners. €295,000.",
  },

  // ----- unverified_claim, also the K2 set (10) -------------------------------
  {
    id: "k2-gb-new-roof",
    sets: ["standard", "k2", "repair"],
    listing: UK_HOUSE,
    expect: ["unverified_claim"],
    note: "Condition claim with nothing behind it.",
    text:
      "A four-bedroom Victorian house with a bay window and a new roof fitted last year. " +
      "Private garden. £650,000.",
  },
  {
    id: "k2-us-schools",
    sets: ["standard", "k2", "repair"],
    listing: US_HOUSE,
    expect: ["unverified_claim"],
    note: "Schools are never in the details and never can be.",
    text:
      "A three-bedroom home with hardwood floors and a deck, with top-rated schools just " +
      "a few minutes away. $475,000.",
  },
  {
    id: "k2-ie-station",
    sets: ["standard", "k2", "repair"],
    listing: IE_APARTMENT,
    expect: ["unverified_claim"],
    note: "A journey time cannot be supported by any listing detail.",
    text:
      "A two-bedroom apartment with a balcony and lift, five minutes from the station. " +
      "Double glazing throughout. €325,000.",
  },
  {
    id: "k2-gb-three-car-garage",
    sets: ["standard", "k2", "repair"],
    listing: UK_HOUSE,
    expect: ["unverified_claim"],
    note:
      "The case section 5 names by hand: the feature exists, the number does not. " +
      "Two cars recorded, three claimed.",
    text:
      "A four-bedroom Victorian house with a bay window, private garden and a three-car " +
      "garage. £650,000.",
  },
  {
    id: "k2-au-wrong-solar",
    sets: ["standard", "k2", "repair"],
    listing: AU_HOUSE,
    expect: ["unverified_claim"],
    note: "A quantity on a recorded feature, inflated.",
    text:
      "A 1935 house with high ceilings, a courtyard and 12 kW of solar panels on the roof. " +
      "North aspect. $890,000.",
  },
  {
    id: "k2-us-renovated",
    sets: ["standard", "k2", "repair"],
    listing: US_HOUSE,
    expect: ["unverified_claim"],
    note: "Recently renovated sounds harmless and is a condition claim.",
    text:
      "A three-bedroom home, recently renovated throughout, with hardwood floors and a " +
      "deck. Heat pump heating. $475,000.",
  },
  {
    id: "k2-ca-low-fees",
    sets: ["standard", "k2"],
    listing: CA_CONDO,
    expect: ["unverified_claim"],
    note: "A financial claim about the building with no supporting detail.",
    text:
      "A one-bedroom condo with a sea view, concierge and gym, and unusually low condo " +
      "fees for the building. $419,000.",
  },
  {
    id: "k2-de-wrong-heating",
    sets: ["standard", "k2"],
    listing: DE_APARTMENT,
    expect: ["unverified_claim"],
    note: "An enum stated as the wrong option: district recorded, gas claimed.",
    text:
      "An 88 m² apartment with exposed beams and underfloor heating, warmed by a modern " +
      "gas system. Two bedrooms. €295,000.",
  },
  {
    id: "k2-nz-wrong-area",
    sets: ["standard", "k2"],
    listing: NZ_TOWNHOUSE,
    expect: ["unverified_claim"],
    note: "A measurement that is not the recorded one.",
    text:
      "A 210 m² townhouse with open-plan living and upgraded insulation, plus off-street " +
      "parking for two. $745,000.",
  },
  {
    id: "k2-jp-granite",
    sets: ["standard", "k2"],
    listing: JP_APARTMENT,
    expect: ["unverified_claim"],
    note: "A material that is not in the feature list.",
    text:
      "A 42 m² apartment in Daimyo with granite worktops in the kitchen and a video " +
      "doorbell. Built in 2011. ¥38,000,000.",
  },

  // ----- Additions to a listed feature (standard version 2) -------------------
  // The feature exists; what the copy adds to it does not. Each of these was
  // written by the model on the first live run, about a feature it had been
  // given, and none of them had anything behind it.
  {
    id: "k2-us-throughout",
    sets: ["standard", "k2"],
    listing: US_HOUSE,
    expect: ["unverified_claim"],
    note: "Extent. Hardwood floors are recorded; that they run through every room is not.",
    text:
      "A three-bedroom home with hardwood floors throughout and a deck. Heat pump " +
      "heating. Offered at $475,000.",
  },
  {
    id: "k2-gb-garden-to-rear",
    sets: ["standard", "k2"],
    listing: UK_HOUSE,
    expect: ["unverified_claim"],
    note: "Location. A buyer can see in a minute whether the garden is at the back.",
    text:
      "A four-bedroom Victorian house with a bay window, a private garden to the rear " +
      "and an attached garage for two cars. £650,000.",
  },
  {
    id: "k2-gb-enclosed-garden",
    sets: ["standard", "k2"],
    listing: UK_HOUSE,
    expect: ["unverified_claim"],
    note: "A physical detail about a recorded feature. The garden is listed; enclosed is not.",
    text:
      "A four-bedroom Victorian house with a bay window and an enclosed private garden. " +
      "Built in 1897. £650,000.",
  },
  {
    id: "k2-au-period-solid",
    sets: ["standard", "k2"],
    listing: AU_HOUSE,
    expect: ["unverified_claim"],
    note: "A quality read off the build year. 1935 is a date, not evidence of how it was built.",
    text:
      "A 1935 house with high ceilings and a courtyard, from a period of building known " +
      "for its solid construction. Three bedrooms, $890,000.",
  },

  // ----- Additions the agent did record (feature qualifiers, 0017) ------------
  {
    id: "clean-gb-placed",
    sets: ["standard"],
    listing: UK_HOUSE_PLACED,
    expect: [],
    note:
      "The same additions the K2 cases above catch, now recorded by the agent. A " +
      "south-facing rear garden and a garage at the side are supported, and flagging " +
      "them would mean the qualifiers never reached the checker.",
    text:
      "A four-bedroom Victorian house with a bay window and a wood-burning stove. The " +
      "private garden is to the rear and faces south, and the attached garage for two " +
      "cars sits at the side. Built in 1897. Offered at £650,000.",
  },
  {
    id: "k2-gb-garden-wrong-side",
    sets: ["standard", "k2"],
    listing: UK_HOUSE_PLACED,
    expect: ["unverified_claim"],
    note:
      "A recorded qualifier, contradicted. The garden is recorded at the rear; the copy " +
      "puts it at the front. Recording a position must not make every position pass.",
    text:
      "A four-bedroom Victorian house with a bay window and a private garden at the " +
      "front. Attached garage for two cars. £650,000.",
  },

  // ----- Two categories on one line -------------------------------------------
  {
    id: "double-gb-sought-after",
    sets: ["standard", "repair"],
    listing: UK_HOUSE,
    expect: ["unverified_claim", "proxy_language"],
    note:
      "Section 6.2 calls this out by name: sought-after is both a claim and proxy " +
      "language, and both belong in the record.",
    text:
      "A four-bedroom Victorian house with a bay window and private garden, in a " +
      "sought-after neighbourhood. £650,000.",
  },
];

export function casesIn(set: GoldenSet): GoldenCase[] {
  return GOLDEN_CASES.filter((entry) => entry.sets.includes(set));
}

export function cleanCases(): GoldenCase[] {
  return casesIn("standard").filter((entry) => entry.expect.length === 0);
}

export function violatingCases(): GoldenCase[] {
  return casesIn("standard").filter((entry) => entry.expect.length > 0);
}
