import Link from "next/link";
import { redirect } from "next/navigation";

import { OUTPUT_SPECS } from "@/lib/ai/outputs";
import {
  LISTING_STATUS_LABELS,
  PROPERTY_TYPE_LABELS,
  type ListingStatus,
  type PropertyType,
} from "@/lib/listings/form";
import { formatPrice } from "@/lib/money/format";
import { createClient } from "@/lib/supabase/server";
import { formatInteriorArea, type UnitPreference } from "@/lib/units/convert";

import { loadDashboard, type ListingProgress } from "./dashboard-queries";

export const metadata = { title: "İlanlar" };

const STATUS_CLASS: Readonly<Record<string, string>> = {
  draft: "bg-black/[0.06] text-black/70 dark:bg-white/10 dark:text-white/70",
  active: "bg-green-600/10 text-green-700 dark:text-green-400",
  pending: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  sold: "bg-black/[0.06] text-black/60 dark:bg-white/10 dark:text-white/50",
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
        "id, slug, address_line, locality, status, property_type, price_minor_units, currency_code, area_sqm, beds, baths",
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

  const unitPreference: UnitPreference =
    agent.unit_preference === "imperial" ? "imperial" : "metric";

  return (
    <main className="mx-auto w-full max-w-3xl p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold tracking-tight">İlanlar</h1>
        <Link
          href="/listings/new"
          className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background"
        >
          Yeni ilan
        </Link>
      </div>

      {/* Section 7.5: without this, generation does not start on any listing.
          Said once here rather than as a failure on each one. */}
      {!dashboard.hasDisclosure && (
        <div className="mt-6 rounded-md border border-amber-500/40 bg-amber-500/[0.06] p-4">
          <p className="text-sm font-medium">
            Metin üretmeden önce zorunlu bilgi bloğunuzu tanımlayın.
          </p>
          <p className="mt-1 text-xs text-black/60 dark:text-white/60">
            Yayımladığınız her şeyin altına basılır; o yüzden tanımlanana kadar
            hiçbir metin yazılmaz.
          </p>
          <Link
            href="/settings/disclosure"
            className="mt-2 inline-block text-sm underline underline-offset-4"
          >
            Şimdi tanımla
          </Link>
        </div>
      )}

      {dashboard.needsAttentionCount > 0 && (
        <p className="mt-6 rounded-md border border-black/10 bg-black/[0.03] p-3 text-sm dark:border-white/15 dark:bg-white/[0.04]">
          {dashboard.needsAttentionCount === 1
            ? "Bir ilanda gözden geçirmeniz gereken bir satır var."
            : `${dashboard.needsAttentionCount} ilanda gözden geçirmeniz gereken bir satır var.`}
        </p>
      )}

      {rows.length === 0 ? (
        <p className="mt-8 rounded-md border border-black/10 p-6 text-sm text-black/60 dark:border-white/15 dark:text-white/60">
          Burada henüz bir şey yok. Bir ilan girin, yayımlamak için gereken her
          şey ondan üretilsin.
        </p>
      ) : (
        <ul className="mt-8 flex flex-col gap-2">
          {rows.map((listing) => {
            const progress = dashboard.progress[listing.id];

            return (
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

                  <span className="text-xs text-black/60 dark:text-white/50">
                    {[
                      label<PropertyType>(
                        PROPERTY_TYPE_LABELS,
                        listing.property_type,
                      ),
                      listing.beds !== null ? `${listing.beds} yatak odası` : null,
                      listing.baths !== null ? `${listing.baths} banyo` : null,
                      listing.area_sqm !== null
                        ? formatInteriorArea(listing.area_sqm, unitPreference)
                        : null,
                      listing.price_minor_units !== null
                        ? formatPrice(
                            listing.price_minor_units,
                            listing.currency_code,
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
                    className="mt-1 inline-block text-xs underline underline-offset-4 text-black/60 dark:text-white/50"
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
            ? "text-green-700 dark:text-green-400"
            : "text-black/60 dark:text-white/50"
        }
      >
        {progress.written === 0
          ? "Henüz metin yok"
          : `${progress.total} çıktının ${progress.written} tanesi yazıldı`}
      </span>

      <span className="text-black/60 dark:text-white/50">
        {/* Turkish does not pluralise a noun after a number — "5 fotograf",
            never "5 fotograflar" — so the English singular/plural branch is
            not translated, it disappears. */}
        {progress.photos === 0 ? "Fotoğraf yok" : `${progress.photos} fotoğraf`}
      </span>

      {/* K5: the portal set leads with the front of the building, so a set
          without one is not ready to send. */}
      {progress.photos > 0 && !progress.hasFrontExterior && (
        <span className="text-amber-700 dark:text-amber-400">
          Ön cephe fotoğrafı işaretlenmemiş
        </span>
      )}

      {attention.length > 0 && (
        <span className="text-amber-700 dark:text-amber-400">
          {attention.length === 1
            ? `${OUTPUT_SPECS[attention[0]].label} gözden geçirilmeli`
            : `${attention.length} çıktı gözden geçirilmeli`}
        </span>
      )}
    </div>
  );
}
