import type { ListingContext } from "@/lib/ai/context";

import type { GoldenListing } from "./cases";

/**
 * A ListingContext from a golden fixture, without a database.
 *
 * The disclosure block is present and short. It is not part of what is being
 * measured — promptFacts strips it before anything reaches a model (K7) — but
 * a context without one is refused, so the fixture carries a plausible line.
 */
export function goldenContext(listing: GoldenListing): ListingContext {
  const context: ListingContext = {
    address: {
      countryCode: listing.countryCode,
      locality: listing.locality,
      line: listing.addressLine,
      ...(listing.adminArea ? { adminArea: listing.adminArea } : {}),
    },
    propertyType: listing.propertyType,
    listingKind: listing.listingKind ?? "sale",
    specs: {
      beds: listing.beds,
      baths: listing.baths,
      // The second half of "3+1". Without it the compound is half-recorded,
      // and a correct "3+1" in the copy becomes a finding.
      rooms: listing.rooms,
      areaSqm: listing.areaSqm,
      lotSqm: listing.lotSqm,
      yearBuilt: listing.yearBuilt,
    },
    unitPreference: listing.unitPreference,
    features: (listing.features ?? []).map((feature) => ({
      slug: feature.slug,
      label: feature.label,
      category: feature.category,
      ...(feature.value ? { value: feature.value } : {}),
      ...(feature.qualifiers ? { qualifiers: feature.qualifiers } : {}),
    })),
    photos: [],
    agent: { name: "Test Agent" },
    disclosureBlock: "Test Agency\nRegistration 000000",
  };

  if (listing.priceMinorUnits !== undefined) {
    context.price = {
      minorUnits: listing.priceMinorUnits,
      currencyCode: listing.currencyCode,
    };
  }

  if (listing.depositMinorUnits !== undefined) {
    context.deposit = {
      minorUnits: listing.depositMinorUnits,
      currencyCode: listing.currencyCode,
    };
  }

  return context;
}
