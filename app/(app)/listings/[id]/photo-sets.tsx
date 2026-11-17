import { photoFileName } from "@/lib/photos/label";
import type { PhotoView } from "@/lib/photos/sets";

/**
 * The two sets an agent downloads (section 7.4).
 *
 * Both come from the same upload. The portal set is the stored file, untouched
 * — K5 allows nothing on it. The marketing set is the same photo with the
 * staging label where K6 requires one.
 *
 * Plain links, one photo each: a zip would be friendlier and needs a
 * dependency this project has not agreed to (K10).
 */
export function PhotoSets({
  listingId,
  photos,
}: {
  listingId: string;
  photos: readonly PhotoView[];
}) {
  if (photos.length === 0) return null;

  const staged = photos.filter((photo) => photo.isVirtuallyStaged).length;

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-sm font-semibold">Foto setleri</h2>
        <p className="mt-1 text-xs text-black/60 dark:text-white/50">
          Aynı fotoğraflar, iki ayrı şekilde hazırlanmış. Hiçbirine rötuş yapılmaz.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <SetColumn
          listingId={listingId}
          photos={photos}
          set="portal"
          title="Portal seti"
          hint="Yüklediğiniz dosyanın aynısı. Logo yok, yazı yok, hiçbir ekleme yok — portalların istediği de bu."
        />
        <SetColumn
          listingId={listingId}
          photos={photos}
          set="marketing"
          title="Pazarlama seti"
          hint={
            staged > 0
              ? `Bunların ${staged} tanesinde "Virtually Staged" etiketi var.`
              : "Kendi kanallarınız için; burada marka öğesi kullanabilirsiniz."
          }
        />
      </div>

      {staged > 0 && (
        <p className="rounded-md border border-black/10 bg-black/[0.03] p-3 text-xs dark:border-white/15 dark:bg-white/[0.04]">
          Sanal döşenmiş fotoğraflarla ilgili bir satır, bu ilanın her metninin
          altına basılır.
        </p>
      )}
    </section>
  );
}

function SetColumn({
  listingId,
  photos,
  set,
  title,
  hint,
}: {
  listingId: string;
  photos: readonly PhotoView[];
  set: "portal" | "marketing";
  title: string;
  hint: string;
}) {
  return (
    <div className="rounded-md border border-black/10 p-4 dark:border-white/15">
      <h3 className="text-sm font-medium">{title}</h3>
      <p className="mt-1 text-xs text-black/60 dark:text-white/50">{hint}</p>

      <ol className="mt-3 flex flex-col gap-1">
        {photos.map((photo, index) => (
          <li key={photo.id} className="flex items-center justify-between gap-2">
            <span className="truncate text-xs text-black/60 dark:text-white/60">
              {photoFileName(set, index + 1, photo.roomLabel)}
              {photo.isFrontExterior && " · ön cephe"}
              {set === "marketing" && photo.isVirtuallyStaged && " · etiketli"}
            </span>
            <a
              href={`/api/export/photo?listing=${listingId}&photo=${photo.id}&set=${set}`}
              download
              className="shrink-0 text-xs underline underline-offset-4"
            >
              İndir
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}
