"use server";

import { revalidatePath } from "next/cache";

import { processListingPhoto } from "@/lib/photos/process";
import {
  isAcceptedPhotoType,
  MAX_PHOTO_UPLOAD_BYTES,
  MAX_PHOTO_UPLOAD_MB,
  PHOTO_BUCKET,
  PHOTO_CONTENT_TYPE,
  PHOTO_EXTENSION,
  PHOTO_UPLOAD_BUCKET,
} from "@/lib/photos/upload-limits";
import { createClient } from "@/lib/supabase/server";

export type PhotoActionResult = { ok: boolean; error?: string };

type Session = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
};

async function session(): Promise<Session | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  return typeof userId === "string" ? { supabase, userId } : null;
}

/**
 * The listing is checked before anything is written to storage. RLS would
 * refuse the row anyway, but only after the object had been uploaded, which
 * would leave a file with no record of why it exists.
 */
async function ownsListing(
  { supabase }: Session,
  listingId: string,
): Promise<boolean> {
  const { data } = await supabase
    .from("listings")
    .select("id")
    .eq("id", listingId)
    .maybeSingle();
  return data !== null;
}

function randomObjectName(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export type PhotoUploadTicket =
  | { ok: true; bucket: string; path: string; token: string }
  | { ok: false; error: string };

/**
 * Step one of two: permission to put one original into the staging bucket.
 *
 * The photograph does not travel through here. A server action's request body
 * is capped by the platform at 4.5 MB, which is less than a camera file, so
 * the browser uploads to storage directly with the signed URL this returns
 * (migration 0023) and the server reads it back in step two.
 *
 * What this still decides is who may write where: the ticket is issued by the
 * agent's own client, for a path under their own id, for a listing they own.
 * A signed URL is a key to one object, not to the bucket.
 */
export async function createPhotoUploadTicket(
  listingId: string,
): Promise<PhotoUploadTicket> {
  const current = await session();
  if (!current) {
    return { ok: false, error: "Oturumunuzun süresi doldu. Tekrar giriş yapın." };
  }
  if (listingId === "" || !(await ownsListing(current, listingId))) {
    return { ok: false, error: "İlan bulunamadı." };
  }

  const path = `${current.userId}/${listingId}/${randomObjectName()}`;
  const { data, error } = await current.supabase.storage
    .from(PHOTO_UPLOAD_BUCKET)
    .createSignedUploadUrl(path);

  if (error || !data) {
    return { ok: false, error: "Yükleme başlatılamadı. Tekrar deneyin." };
  }

  return { ok: true, bucket: PHOTO_UPLOAD_BUCKET, path: data.path, token: data.token };
}

/**
 * Step two: read the original the browser staged, resize it, keep the result.
 *
 * The original is deleted either way. It exists only so that sharp has
 * something to read, and keeping it would double what every listing costs in
 * storage while giving nobody anything — the stored object is the photograph
 * (K1: a proportional resize and a format conversion, nothing else).
 */
export async function saveListingPhoto(
  formData: FormData,
): Promise<PhotoActionResult> {
  const current = await session();
  if (!current) return { ok: false, error: "Oturumunuzun süresi doldu. Tekrar giriş yapın." };

  const listingId = String(formData.get("listingId") ?? "");
  if (listingId === "" || !(await ownsListing(current, listingId))) {
    return { ok: false, error: "İlan bulunamadı." };
  }

  // K6. "yes" or "no" and nothing else — no default, no falling back to false.
  // An unanswered question stops this here, before the column that cannot
  // hold an unanswered one is ever reached. The staged original is not a
  // photo of anything until this row exists, which is why splitting the
  // upload in two does not loosen the rule.
  const staged = String(formData.get("virtuallyStaged") ?? "");
  if (staged !== "yes" && staged !== "no") {
    return {
      ok: false,
      error: "Yüklemeden önce bu fotoğrafın sanal olarak döşenip döşenmediğini belirtin.",
    };
  }

  // Only ever a path this agent could have been given a ticket for. A path
  // from somewhere else is refused here, and would be refused again by the
  // storage policy — but saying so here keeps the reason readable.
  const uploadPath = String(formData.get("uploadPath") ?? "");
  if (!uploadPath.startsWith(`${current.userId}/${listingId}/`)) {
    return { ok: false, error: "Yükleme bulunamadı. Fotoğrafı tekrar seçin." };
  }

  const discardOriginal = async () => {
    await current.supabase.storage.from(PHOTO_UPLOAD_BUCKET).remove([uploadPath]);
  };

  const { data: original, error: downloadError } = await current.supabase.storage
    .from(PHOTO_UPLOAD_BUCKET)
    .download(uploadPath);

  if (downloadError || !original) {
    return { ok: false, error: "Yüklenen dosya okunamadı. Tekrar deneyin." };
  }

  if (original.size > MAX_PHOTO_UPLOAD_BYTES) {
    await discardOriginal();
    return {
      ok: false,
      error:
        `Fotoğraf ${MAX_PHOTO_UPLOAD_MB} MB sınırını aşıyor. ` +
        `Daha küçük bir dosya seçin.`,
    };
  }
  if (!isAcceptedPhotoType(original.type)) {
    await discardOriginal();
    return { ok: false, error: "Bu dosya okuyabileceğimiz bir fotoğraf değil." };
  }

  let bytes: Uint8Array;
  try {
    bytes = await processListingPhoto(await original.arrayBuffer());
  } catch {
    await discardOriginal();
    return { ok: false, error: "Bu fotoğraf okunamadı. JPEG olarak deneyin." };
  }

  const path = `${current.userId}/${listingId}/${randomObjectName()}.${PHOTO_EXTENSION}`;
  const { error: uploadError } = await current.supabase.storage
    .from(PHOTO_BUCKET)
    .upload(path, bytes, { contentType: PHOTO_CONTENT_TYPE, upsert: false });

  if (uploadError) {
    await discardOriginal();
    return { ok: false, error: "Fotoğraf yüklenemedi. Tekrar deneyin." };
  }

  await discardOriginal();

  const { data: last } = await current.supabase
    .from("listing_photos")
    .select("sort_order")
    .eq("listing_id", listingId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await current.supabase.from("listing_photos").insert({
    listing_id: listingId,
    storage_path: path,
    sort_order: (last?.sort_order ?? -1) + 1,
    third_party_virtually_staged: staged === "yes",
    room_label: String(formData.get("roomLabel") ?? "").trim() || null,
  });

  if (error) {
    // The object is already up; remove it rather than leave it unreferenced.
    await current.supabase.storage.from(PHOTO_BUCKET).remove([path]);
    return { ok: false, error: "Fotoğraf kaydedilemedi. Tekrar deneyin." };
  }

  revalidatePath(`/listings/${listingId}`);
  return { ok: true };
}

export async function setFrontExterior(formData: FormData): Promise<void> {
  const current = await session();
  if (!current) return;

  const listingId = String(formData.get("listingId") ?? "");
  const photoId = String(formData.get("photoId") ?? "");
  if (listingId === "" || photoId === "") return;

  // Only one photo per listing may carry the flag (K5, unique index in
  // migration 0006), so the old one is cleared first. The other order would
  // hit the index and fail.
  await current.supabase
    .from("listing_photos")
    .update({ is_front_exterior: false })
    .eq("listing_id", listingId)
    .eq("is_front_exterior", true);

  await current.supabase
    .from("listing_photos")
    .update({ is_front_exterior: true })
    .eq("id", photoId)
    .eq("listing_id", listingId);

  revalidatePath(`/listings/${listingId}`);
}

export async function movePhoto(formData: FormData): Promise<void> {
  const current = await session();
  if (!current) return;

  const listingId = String(formData.get("listingId") ?? "");
  const photoId = String(formData.get("photoId") ?? "");
  const direction = String(formData.get("direction") ?? "");
  if (listingId === "" || photoId === "") return;
  if (direction !== "up" && direction !== "down") return;

  const { data: photos } = await current.supabase
    .from("listing_photos")
    .select("id, sort_order, created_at")
    .eq("listing_id", listingId)
    .order("sort_order")
    .order("created_at");

  if (!photos) return;

  const index = photos.findIndex((photo) => photo.id === photoId);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= photos.length) return;

  const reordered = [...photos];
  const [moved] = reordered.splice(index, 1);
  if (moved) reordered.splice(target, 0, moved);

  // Rewriting the whole run rather than swapping two values: sort_order is not
  // unique, so a swap is only correct when the two happen to differ.
  await Promise.all(
    reordered.map((photo, position) =>
      current.supabase
        .from("listing_photos")
        .update({ sort_order: position })
        .eq("id", photo.id),
    ),
  );

  revalidatePath(`/listings/${listingId}`);
}

export async function deletePhoto(formData: FormData): Promise<void> {
  const current = await session();
  if (!current) return;

  const listingId = String(formData.get("listingId") ?? "");
  const photoId = String(formData.get("photoId") ?? "");
  if (listingId === "" || photoId === "") return;

  const { data: photo } = await current.supabase
    .from("listing_photos")
    .select("storage_path")
    .eq("id", photoId)
    .eq("listing_id", listingId)
    .maybeSingle();

  if (!photo) return;

  await current.supabase.from("listing_photos").delete().eq("id", photoId);
  await current.supabase.storage.from(PHOTO_BUCKET).remove([photo.storage_path]);

  revalidatePath(`/listings/${listingId}`);
}

/**
 * Renames a stored photograph's room.
 *
 * The label was asked for once, at upload, and then frozen. An agent who
 * uploads twenty-five photographs in one go rarely labels them all, and
 * nothing afterwards could add one — which matters because the label is the
 * only thing the reel script's shot list has to go on, and a mislabelled room
 * sends the model to the wrong part of the flat.
 *
 * K1 and K6 are untouched: this writes one text column and no pixel, and the
 * staging answer is a different column that nothing here can reach.
 */
export async function setRoomLabel(formData: FormData): Promise<void> {
  const current = await session();
  if (!current) return;

  const listingId = String(formData.get("listingId") ?? "");
  const photoId = String(formData.get("photoId") ?? "");
  if (listingId === "" || photoId === "") return;

  // Empty clears it rather than storing a blank: an unlabelled photograph and
  // one labelled "" must read the same way to the writers (K2).
  const label = String(formData.get("roomLabel") ?? "")
    .trim()
    .slice(0, 60);

  await current.supabase
    .from("listing_photos")
    .update({ room_label: label === "" ? null : label })
    .eq("id", photoId)
    .eq("listing_id", listingId);

  revalidatePath(`/listings/${listingId}`);
}
