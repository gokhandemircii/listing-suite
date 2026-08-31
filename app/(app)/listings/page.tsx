import Link from "next/link";
import { redirect } from "next/navigation";

import {
  LISTING_STATUS_LABELS,
  PROPERTY_TYPE_LABELS,
  type ListingStatus,
  type PropertyType,
} from "@/lib/listings/form";
import { formatPrice } from "@/lib/money/format";
import { createClient } from "@/lib/supabase/server";
import { formatInteriorArea, type UnitPreference } from "@/lib/units/convert";

export const metadata = { title: "Listings" };

const STATUS_CLASS: Readonly<Record<string, string>> = {
  draft: "bg-black/[0.06] text-black/70 dark:bg-white/10 dark:text-white/70",
  active: "bg-green-600/10 text-green-700 dark:text-green-400",
  pending: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  sold: "bg-black/[0.06] text-black/50 dark:bg-white/10 dark:text-white/50",
};

function label<T extends string>(
  labels: Readonly<Record<T, string>>,
  value: string,
): string {
  return (labels as Readonly<Record<string, string>>)[value] ?? value;
}

export default async function ListingsPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") redirect("/login");

  const [{ data: agent }, { data: listings }] = await Promise.all([
    supabase.from("agents").select("unit_preference").eq("id", userId).maybeSingle(),
    supabase
      .from("listings")
      .select(
        "id, address_line, locality, status, property_type, price_minor_units, currency_code, area_sqm, beds, baths",
      )
      .order("updated_at", { ascending: false }),
  ]);

  if (!agent) redirect("/onboarding");

  const unitPreference: UnitPreference =
    agent.unit_preference === "imperial" ? "imperial" : "metric";

  return (
    <main className="mx-auto w-full max-w-3xl p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold tracking-tight">Listings</h1>
        <Link
          href="/listings/new"
          className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background"
        >
          New listing
        </Link>
      </div>

      {(listings ?? []).length === 0 ? (
        <p className="mt-8 rounded-md border border-black/10 p-6 text-sm text-black/60 dark:border-white/15 dark:text-white/60">
          Nothing here yet. Add a listing once and everything you need to
          publish it comes from that.
        </p>
      ) : (
        <ul className="mt-8 flex flex-col gap-2">
          {(listings ?? []).map((listing) => (
            <li key={listing.id}>
              <Link
                href={`/listings/${listing.id}`}
                className="flex flex-col gap-1 rounded-md border border-black/10 p-4 hover:border-black/30 dark:border-white/15 dark:hover:border-white/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="text-sm font-medium">
                    {listing.address_line}
                  </span>
                  <span
                    className={`shrink-0 rounded px-2 py-0.5 text-xs ${
                      STATUS_CLASS[listing.status] ?? STATUS_CLASS.draft
                    }`}
                  >
                    {label<ListingStatus>(LISTING_STATUS_LABELS, listing.status)}
                  </span>
                </div>

                <span className="text-sm text-black/60 dark:text-white/60">
                  {listing.locality}
                </span>

                <span className="text-xs text-black/50 dark:text-white/50">
                  {[
                    label<PropertyType>(PROPERTY_TYPE_LABELS, listing.property_type),
                    listing.beds !== null ? `${listing.beds} bed` : null,
                    listing.baths !== null ? `${listing.baths} bath` : null,
                    listing.area_sqm !== null
                      ? formatInteriorArea(listing.area_sqm, unitPreference)
                      : null,
                    listing.price_minor_units !== null
                      ? formatPrice(listing.price_minor_units, listing.currency_code)
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
