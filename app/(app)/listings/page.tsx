import Link from "next/link";
import { redirect } from "next/navigation";

import { OUTPUT_SPECS } from "@/lib/ai/outputs";
import {
  browseListings,
  filtersAreActive,
  parseBrowseFilters,
} from "@/lib/listings/browse";
import {
  LISTING_STATUSES,
  listingStatusLabel,
  PROPERTY_TYPE_LABELS,
  type ListingStatus,
  type PropertyType,
} from "@/lib/listings/form";
import { formatListingPrice } from "@/lib/money/format";
import { createClient } from "@/lib/supabase/server";
import { formatInteriorArea, type UnitPreference } from "@/lib/units/convert";

import { loadDashboard, type ListingProgress } from "./dashboard-queries";
import { ListingFilters } from "./listing-filters";

export const metadata = { title: "İlanlar" };

/**
 * Only one of the four statuses means the listing is live and working, and
 * that is the one the accent is spent on. Painting all four would make the
 * colour mean "status" rather than "published", and the agent scanning the
 * list would have to read every badge instead of seeing them.
 */
const STATUS_CLASS: Readonly<Record<string, string>> = {
  draft: "ui-chip",
  active: "ui-chip ui-chip-accent",
  pending: "ui-chip border-line-strong text-ink",
  sold: "ui-chip text-ink-faint",
};

/**
 * Both values arrive from the database as plain strings. An unrecognised
 * status is shown as it was stored rather than renamed to a guess, and an
 * unrecognised kind reads as a sale, which is what the column defaults to.
 */
function statusLabel(status: string, kind: string): string {
  if (!(LISTING_STATUSES as readonly string[]).includes(status)) return status;
  return listingStatusLabel(
    status as ListingStatus,
    kind === "rent" ? "rent" : "sale",
  );
}

function label<T extends string>(
  labels: Readonly<Record<T, string>>,
  value: string,
): string {
  return (labels as Readonly<Record<string, string>>)[value] ?? value;
}

export default async function ListingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = parseBrowseFilters(await searchParams);
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") redirect("/login");

  const [{ data: agent }, { data: listings }] = await Promise.all([
    supabase.from("agents").select("unit_preference").eq("id", userId).maybeSingle(),
    supabase
      .from("listings")
      .select(
        "id, slug, address_line, locality, admin_area, portal_reference, status, property_type, listing_kind, price_minor_units, currency_code, area_sqm, beds, baths",
      )
      .order("updated_at", { ascending: false }),
  ]);

  if (!agent) redirect("/onboarding");

  const rows = listings ?? [];
  const dashboard = await loadDashboard(
    supabase,
    userId,
    rows.map((row) => row.id),
  );

  /* The counts above the list are read from every listing, not the narrowed
     view: a search is not a reason to stop saying that something elsewhere
     needs an eye. */
  const shown = browseListings(rows, filters);
  const narrowed = filtersAreActive(filters);

  const unitPreference: UnitPreference =
    agent.unit_preference === "imperial" ? "imperial" : "metric";

  return (
    <main className="ui-page max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="ui-title">İlanlar</h1>
          <p className="ui-sub mt-1.5">
            Bir ilan girin, yayına hazır her şey ondan üretilsin.
          </p>
        </div>
        <Link href="/listings/new" className="btn-primary">
          Yeni ilan
        </Link>
      </div>

      {/* Section 7.5: without this, generation does not start on any listing.
          Said once here rather than as a failure on each one. */}
      {!dashboard.hasDisclosure && (
        <div className="ui-notice mt-8">
          <p className="font-medium">
            Metin üretmeden önce zorunlu bilgi bloğunuzu tanımlayın.
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Yayımladığınız her şeyin altına basılır; o yüzden tanımlanana kadar
            hiçbir metin yazılmaz.
          </p>
          <Link
            href="/settings/disclosure"
            className="ui-link mt-2 inline-block text-[13px]"
          >
            Şimdi tanımla
          </Link>
        </div>
      )}

      {dashboard.needsAttentionCount > 0 && (
        <p className="ui-panel mt-6 text-sm">
          {dashboard.needsAttentionCount === 1
            ? "Bir ilanda gözden geçirmeniz gereken bir satır var."
            : `${dashboard.needsAttentionCount} ilanda gözden geçirmeniz gereken bir satır var.`}
        </p>
      )}

      {/* Offered once the list is long enough to be worth narrowing. Below
          that it is four controls over three cards. */}
      {rows.length > 4 && (
        <ListingFilters
          filters={filters}
          active={narrowed}
          shown={shown.length}
          total={rows.length}
        />
      )}

      {rows.length === 0 ? (
        <div className="mt-10 border-t border-line pt-10">
          <p className="font-serif text-xl">Henüz bir ilanınız yok.</p>
          <p className="ui-sub mt-2 max-w-sm">
            Adres, oda, alan, fiyat ve özellikleri bir kez girin; ilan metni,
            sosyal medya metinleri, broşür ve mülk sayfası birlikte gelsin.
          </p>
          <Link href="/listings/new" className="btn-primary mt-6">
            İlk ilanı girin
          </Link>
        </div>
      ) : (
        <ul className="mt-8 flex flex-col gap-2.5">
          {shown.map((listing) => {
            const progress = dashboard.progress[listing.id];

            return (
              <li key={listing.id}>
                <Link
                  href={`/listings/${listing.id}`}
                  className="ui-panel flex flex-col gap-1 transition-colors duration-150 hover:border-line-strong"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-[15px] font-medium">
                      {listing.address_line}
                    </span>
                    <span
                      className={`shrink-0 ${
                        STATUS_CLASS[listing.status] ?? STATUS_CLASS.draft
                      }`}
                    >
                      {statusLabel(listing.status, listing.listing_kind)}
                    </span>
                  </div>

                  <span className="text-sm text-ink-muted">
                    {listing.locality}
                  </span>

                  <span className="tnum text-xs text-ink-faint">
                    {[
                      `${
                        listing.listing_kind === "rent" ? "Kiralık" : "Satılık"
                      } ${label<PropertyType>(
                        PROPERTY_TYPE_LABELS,
                        listing.property_type,
                      ).toLocaleLowerCase("tr")}`,
                      listing.beds !== null ? `${listing.beds} yatak odası` : null,
                      listing.baths !== null ? `${listing.baths} banyo` : null,
                      listing.area_sqm !== null
                        ? formatInteriorArea(listing.area_sqm, unitPreference)
                        : null,
                      listing.price_minor_units !== null
                        ? formatListingPrice(
                            listing.price_minor_units,
                            listing.currency_code,
                            listing.listing_kind,
                          )
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>

                  {progress && <Progress progress={progress} />}
                </Link>

                {progress?.hasPageCopy && listing.status !== "draft" && (
                  <a
                    href={`/p/${listing.slug}`}
                    className="ui-link mt-1.5 ml-1 inline-block text-xs text-ink-faint"
                  >
                    Mülk sayfasını görüntüle
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

function Progress({ progress }: { progress: ListingProgress }) {
  const attention = progress.needsAttention;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <span
        className={
          progress.written === progress.total
            ? "text-ink-muted"
            : "text-ink-faint"
        }
      >
        {progress.written === 0
          ? "Henüz metin yok"
          : `${progress.total} çıktının ${progress.written} tanesi yazıldı`}
      </span>

      <span className="text-ink-faint">
        {/* Turkish does not pluralise a noun after a number — "5 fotograf",
            never "5 fotograflar" — so the English singular/plural branch is
            not translated, it disappears. */}
        {progress.photos === 0 ? "Fotoğraf yok" : `${progress.photos} fotoğraf`}
      </span>

      {/* K5: the portal set leads with the front of the building, so a set
          without one is not ready to send. */}
      {progress.photos > 0 && !progress.hasFrontExterior && (
        <span className="text-accent">
          Ön cephe fotoğrafı işaretlenmemiş
        </span>
      )}

      {attention.length > 0 && (
        <span className="text-accent">
          {attention.length === 1
            ? `${OUTPUT_SPECS[attention[0]].label} gözden geçirilmeli`
            : `${attention.length} çıktı gözden geçirilmeli`}
        </span>
      )}
    </div>
  );
}
