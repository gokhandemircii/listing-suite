"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import type { PhotoView } from "@/lib/photos/sets";
import { createClient } from "@/lib/supabase/client";
import {
  ACCEPTED_PHOTO_UPLOAD_TYPES,
  MAX_PHOTO_UPLOAD_BYTES,
  MAX_PHOTO_UPLOAD_MB,
  PHOTO_MIN_EDGE,
  isPrintTooSmall,
} from "@/lib/photos/upload-limits";

import {
  createPhotoUploadTicket,
  deletePhoto,
  movePhoto,
  saveListingPhoto,
  setFrontExterior,
  setRoomLabel,
} from "./photo-actions";

type Pending = {
  key: string;
  file: File;
  previewUrl: string;
  /** null until the agent answers. K6 — there is no default. */
  staged: "yes" | "no" | null;
  roomLabel: string;
  /** Read off the preview image once it loads; null until then. */
  pixels: { width: number; height: number } | null;
};

const fieldClass =
  "ui-field";

const iconButtonClass = "btn btn-sm px-2.5 py-1 text-[11px]";

export function Photos({
  listingId,
  photos,
}: {
  listingId: string;
  photos: readonly PhotoView[];
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingRef = useRef<Pending[]>([]);

  const [pending, setPending] = useState<Pending[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [storedPixels, setStoredPixels] = useState<
    Record<string, { width: number; height: number }>
  >({});

  // Object URLs outlive the render that made them, so they are revoked when
  // the component goes away rather than left for the browser to keep.
  useEffect(
    () => () => {
      for (const item of pendingRef.current) URL.revokeObjectURL(item.previewUrl);
    },
    [],
  );

  function track(next: Pending[]) {
    pendingRef.current = next;
    setPending(next);
  }

  function addFiles(files: FileList | null) {
    if (!files) return;

    // Checked here rather than at upload time. The server checks it too, but
    // the server never sees an oversized body — the platform refuses it first
    // (see MAX_PHOTO_UPLOAD_BYTES), so the only place this can be said in
    // words the agent can act on is before the request is made.
    const chosen = Array.from(files);
    const tooLarge = chosen.filter((file) => file.size > MAX_PHOTO_UPLOAD_BYTES);
    const added: Pending[] = chosen
      .filter((file) => file.size <= MAX_PHOTO_UPLOAD_BYTES)
      .map((file, index) => ({
        key: `${Date.now()}-${index}-${file.name}`,
        file,
        previewUrl: URL.createObjectURL(file),
        staged: null,
        roomLabel: "",
        pixels: null,
      }));

    setError(
      tooLarge.length === 0
        ? null
        : `${tooLarge.length} fotoğraf ${MAX_PHOTO_UPLOAD_MB} MB sınırını ` +
            `aştığı için eklenmedi: ${tooLarge.map((file) => file.name).join(", ")}.`,
    );

    track([...pendingRef.current, ...added]);
    if (inputRef.current) inputRef.current.value = "";
  }

  function update(key: string, changes: Partial<Pending>) {
    track(
      pendingRef.current.map((item) =>
        item.key === key ? { ...item, ...changes } : item,
      ),
    );
  }

  function remove(key: string) {
    const item = pendingRef.current.find((candidate) => candidate.key === key);
    if (item) URL.revokeObjectURL(item.previewUrl);
    track(pendingRef.current.filter((candidate) => candidate.key !== key));
  }

  const unanswered = pending.filter((item) => item.staged === null).length;

  async function upload() {
    setBusy(true);
    setError(null);

    const queue = [...pendingRef.current];
    const failed: Pending[] = [];

    const storage = createClient();

    try {
      // One photo at a time, and in two steps each. The file itself goes
      // straight from here to storage with a signed URL: a server action's
      // request body is capped at 4.5 MB by the platform, which is less than
      // a camera photograph, so anything that went through the server could
      // never be large enough to print well.
      for (let index = 0; index < queue.length; index++) {
        const item = queue[index];
        if (!item || item.staged === null) continue;

        const position = `${queue.length} fotoğraftan ${index + 1}.`;
        setProgress(`${position} yükleniyor…`);

        // Every await below can throw, not just return a failure: a dropped
        // connection, a timeout, a refused body. Without this the rejection
        // escaped upload() entirely — busy stayed true, the counter froze on
        // the photo that failed, and the agent was left reading "1.
        // yükleniyor…" forever with nothing to click.
        try {
          const ticket = await createPhotoUploadTicket(listingId);
          if (!ticket.ok) {
            failed.push(item);
            setError(ticket.error);
            continue;
          }

          const sent = await storage.storage
            .from(ticket.bucket)
            .uploadToSignedUrl(ticket.path, ticket.token, item.file, {
              contentType: item.file.type,
            });

          if (sent.error) {
            failed.push(item);
            setError(`"${item.file.name}" yüklenemedi. Tekrar deneyin.`);
            continue;
          }

          setProgress(`${position} kaydediliyor…`);

          const formData = new FormData();
          formData.set("listingId", listingId);
          formData.set("uploadPath", ticket.path);
          formData.set("virtuallyStaged", item.staged);
          formData.set("roomLabel", item.roomLabel);

          const result = await saveListingPhoto(formData);
          if (result.ok) {
            URL.revokeObjectURL(item.previewUrl);
          } else {
            failed.push(item);
            setError(result.error ?? "Bir fotoğraf yüklenemedi.");
          }
        } catch {
          failed.push(item);
          setError(
            `"${item.file.name}" yüklenirken bağlantı koptu. Tekrar deneyin.`,
          );
        }
      }
    } finally {
      // Whatever happened above, the form has to come back. The photos that
      // did not make it stay in the list so they can be retried.
      track(failed);
      setBusy(false);
      setProgress(null);
      router.refresh();
    }
  }

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h2 className="ui-section-title">Fotoğraflar</h2>
        <p className="ui-sub mt-1.5 max-w-prose">
          Olduğu gibi yüklenir. Fotoğraflar yalnızca boyutlandırılır, içeriğine
          asla dokunulmaz.
        </p>
      </div>

      {photos.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-3">
          {photos.map((photo, index) => (
            <li
              key={photo.id}
              className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-2.5"
            >
              <div className="flex h-32 items-center justify-center overflow-hidden rounded-lg bg-ground">
                {photo.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photo.url}
                    alt={photo.roomLabel ?? "İlan fotoğrafı"}
                    className="h-full w-full object-cover"
                    // Measured in the browser rather than on the server. The
                    // dimensions are not in the database and reading them
                    // would mean fetching every stored object on every page
                    // load; the grid has already decoded them anyway.
                    onLoad={(event) => {
                      // Read before the setter: React clears currentTarget
                      // once the handler returns, and the updater below runs
                      // later, so reaching for it in there throws.
                      const size = {
                        width: event.currentTarget.naturalWidth,
                        height: event.currentTarget.naturalHeight,
                      };
                      setStoredPixels((current) => ({
                        ...current,
                        [photo.id]: size,
                      }));
                    }}
                  />
                ) : (
                  <span className="text-xs text-ink-muted">
                    Görüntülenemiyor
                  </span>
                )}
              </div>

              {(() => {
                const size = storedPixels[photo.id];
                if (!size || !isPrintTooSmall(size.width, size.height)) return null;
                return (
                  <p className="text-xs text-accent">
                    {size.width}×{size.height} piksel — broşürde bulanık çıkar.
                  </p>
                );
              })()}

              <div className="flex flex-wrap gap-1">
                {photo.isFrontExterior && (
                  <span className="ui-chip">
                    Ön cephe
                  </span>
                )}
                {photo.isVirtuallyStaged && (
                  <span className="ui-chip ui-chip-accent">
                    Sanal döşenmiş
                  </span>
                )}
              </div>

              {/* Editable, because the label was asked for once at upload
                  and twenty-five photographs rarely all get one — and it is
                  the only thing the shot list has to go on. */}
              <PhotoAction
                action={setRoomLabel}
                listingId={listingId}
                photoId={photo.id}
              >
                <div className="flex items-center gap-1">
                  <label className="sr-only" htmlFor={`room-${photo.id}`}>
                    Oda adı
                  </label>
                  <input
                    id={`room-${photo.id}`}
                    name="roomLabel"
                    type="text"
                    maxLength={60}
                    defaultValue={photo.roomLabel ?? ""}
                    placeholder="Oda adı"
                    className="ui-field h-7 min-w-0 flex-1 py-0 text-xs"
                  />
                  <button type="submit" className={iconButtonClass}>
                    Kaydet
                  </button>
                </div>
              </PhotoAction>

              <div className="flex flex-wrap items-center gap-1">
                <PhotoAction action={movePhoto} listingId={listingId} photoId={photo.id}>
                  <input type="hidden" name="direction" value="up" />
                  <button type="submit" className={iconButtonClass} disabled={index === 0}>
                    Yukarı
                  </button>
                </PhotoAction>

                <PhotoAction action={movePhoto} listingId={listingId} photoId={photo.id}>
                  <input type="hidden" name="direction" value="down" />
                  <button
                    type="submit"
                    className={iconButtonClass}
                    disabled={index === photos.length - 1}
                  >
                    Aşağı
                  </button>
                </PhotoAction>

                {!photo.isFrontExterior && (
                  <PhotoAction
                    action={setFrontExterior}
                    listingId={listingId}
                    photoId={photo.id}
                  >
                    <button type="submit" className={iconButtonClass}>
                      Ön cephe yap
                    </button>
                  </PhotoAction>
                )}

                <PhotoAction action={deletePhoto} listingId={listingId} photoId={photo.id}>
                  <button
                    type="submit"
                    className="btn-danger btn-sm px-2.5 py-1 text-[11px]"
                  >
                    Sil
                  </button>
                </PhotoAction>
              </div>
            </li>
          ))}
        </ul>
      )}

      {photos.length > 0 && !photos.some((photo) => photo.isFrontExterior) && (
        <p className="ui-panel-quiet p-3 text-xs">
          Mülkün ön cephesini gösteren fotoğrafı işaretleyin. Portala giden
          setin ilk fotoğrafı o olur.
        </p>
      )}

      <div className="ui-panel flex flex-col gap-4">
        <input
          ref={inputRef}
          type="file"
          multiple
          aria-label="Fotoğraf ekle"
          accept={ACCEPTED_PHOTO_UPLOAD_TYPES.join(",")}
          onChange={(event) => addFiles(event.target.files)}
          className="ui-file"
        />
        <p className="text-xs text-ink-faint">
          Fotoğraf başına en fazla {MAX_PHOTO_UPLOAD_MB} MB.
        </p>

        {pending.length > 0 && (
          <ul className="flex flex-col gap-4">
            {pending.map((item) => (
              <li
                key={item.key}
                className="flex gap-3 border-t border-line pt-4"
              >
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-ground">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.previewUrl}
                    alt=""
                    className="h-full w-full object-cover"
                    // The preview already decodes the file, so its own
                    // dimensions are the cheapest reading of them there is.
                    onLoad={(event) => {
                      const pixels = {
                        width: event.currentTarget.naturalWidth,
                        height: event.currentTarget.naturalHeight,
                      };
                      update(item.key, { pixels });
                    }}
                  />
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <span className="truncate text-xs text-ink-muted">
                    {item.file.name}
                  </span>

                  {item.pixels &&
                    isPrintTooSmall(item.pixels.width, item.pixels.height) && (
                      <p className="text-xs text-accent">
                        Bu fotoğraf {item.pixels.width}×{item.pixels.height}{" "}
                        piksel. Broşürde ve portal setinde bulanık çıkar —
                        uzun kenarı en az {PHOTO_MIN_EDGE} piksel olan
                        orijinalini yükleyin. Fotoğrafı büyütmüyoruz.
                      </p>
                    )}

                  <fieldset className="flex flex-wrap items-center gap-3">
                    <legend className="sr-only">
                      Bu fotoğraf sanal olarak döşendi mi?
                    </legend>
                    <span className="text-xs font-medium">
                      Sanal döşeme?
                    </span>
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs">
                      <input
                        className="ui-check h-3.5 w-3.5"
                        type="radio"
                        name={`staged-${item.key}`}
                        checked={item.staged === "no"}
                        onChange={() => update(item.key, { staged: "no" })}
                      />
                      Hayır
                    </label>
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs">
                      <input
                        className="ui-check h-3.5 w-3.5"
                        type="radio"
                        name={`staged-${item.key}`}
                        checked={item.staged === "yes"}
                        onChange={() => update(item.key, { staged: "yes" })}
                      />
                      Evet
                    </label>
                    {item.staged === null && (
                      <span className="text-xs text-ink-faint">
                        Yüklemeden önce gerekli
                      </span>
                    )}
                  </fieldset>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Oda (isteğe bağlı)"
                      value={item.roomLabel}
                      onChange={(event) =>
                        update(item.key, { roomLabel: event.target.value })
                      }
                      className={`${fieldClass} py-1`}
                      aria-label={`${item.file.name} için oda`}
                    />
                    <button
                      type="button"
                      onClick={() => remove(item.key)}
                      className={iconButtonClass}
                    >
                      Kaldır
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {pending.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={upload}
              disabled={busy || unanswered > 0}
              className="btn-primary"
            >
              {busy ? "Yükleniyor…" : `${pending.length} fotoğrafı yükle`}
            </button>
            {unanswered > 0 && (
              <span className="text-xs text-ink-muted">
                {/* K6: no plural branch needed — Turkish does not inflect a
                    noun after a number. */}
                {unanswered} fotoğraf için sanal döşeme sorusu yanıtlanmadı.
              </span>
            )}
            {progress && (
              <span className="text-xs text-ink-muted">
                {progress}
              </span>
            )}
          </div>
        )}

        <p className="text-xs text-ink-faint">
          Bir fotoğrafı üçüncü bir taraf sanal olarak döşediyse bunu belirtin.
          Döşenmiş fotoğraflar pazarlama çıktılarının hepsinde etiketlenir ve
          ilan metnine bir satır eklenir.
        </p>

        {error && (
          <p role="alert" className="ui-error">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}

function PhotoAction({
  action,
  listingId,
  photoId,
  children,
}: {
  action: (formData: FormData) => Promise<void>;
  listingId: string;
  photoId: string;
  children: React.ReactNode;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="listingId" value={listingId} />
      <input type="hidden" name="photoId" value={photoId} />
      {children}
    </form>
  );
}
