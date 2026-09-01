import { type NextRequest } from "next/server";

import { photoFileName } from "@/lib/photos/label";
import { renderMarketingPhoto, renderPortalPhoto } from "@/lib/photos/render";
import { orderPhotos } from "@/lib/photos/sets";
import { PHOTO_BUCKET } from "@/lib/photos/upload-limits";
import { createClient } from "@/lib/supabase/server";

/**
 * Downloads for the two photo sets (section 7.4).
 *
 * One photo per request. A zip of the whole set would be friendlier and needs
 * a dependency this project has not agreed to (K10), so the page lists the set
 * and the agent takes what they need.
 *
 * Authorisation is RLS, not a check written here: the query runs as the signed
 * -in agent, so a photo belonging to someone else simply does not come back.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ type: string }> },
) {
  const { type } = await params;
  if (type !== "photo") {
    return new Response("Not found", { status: 404 });
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (typeof claims?.claims?.sub !== "string") {
    return new Response("Unauthorized", { status: 401 });
  }

  const url = new URL(request.url);
  const listingId = url.searchParams.get("listing") ?? "";
  const photoId = url.searchParams.get("photo") ?? "";
  const set = url.searchParams.get("set");

  if (listingId === "" || photoId === "" || (set !== "portal" && set !== "marketing")) {
    return new Response("Bad request", { status: 400 });
  }

  const { data: photos } = await supabase
    .from("listing_photos")
    .select(
      "id, storage_path, sort_order, created_at, is_front_exterior, third_party_virtually_staged, room_label",
    )
    .eq("listing_id", listingId);

  if (!photos || photos.length === 0) {
    return new Response("Not found", { status: 404 });
  }

  // The set's order decides the filename, so a folder of downloads sorts the
  // way the set does — front exterior first (K5).
  const ordered = orderPhotos(
    photos.map((row) => ({
      id: row.id,
      storagePath: row.storage_path,
      sortOrder: row.sort_order,
      createdAt: row.created_at,
      isFrontExterior: row.is_front_exterior,
      isVirtuallyStaged: row.third_party_virtually_staged,
      roomLabel: row.room_label,
    })),
  );

  const position = ordered.findIndex((photo) => photo.id === photoId);
  const photo = ordered[position];
  if (!photo) return new Response("Not found", { status: 404 });

  const { data: file, error } = await supabase.storage
    .from(PHOTO_BUCKET)
    .download(photo.storagePath);

  if (error || !file) {
    return new Response("Not found", { status: 404 });
  }

  const stored = new Uint8Array(await file.arrayBuffer());

  let bytes: Uint8Array;
  try {
    bytes =
      set === "portal"
        ? renderPortalPhoto(stored)
        : await renderMarketingPhoto(stored, photo.isVirtuallyStaged);
  } catch (cause) {
    console.error(`[export] could not render ${set} photo: ${String(cause)}`);
    return new Response("Could not prepare that photo", { status: 500 });
  }

  const filename = photoFileName(set, position + 1, photo.roomLabel);

  return new Response(bytes as unknown as BodyInit, {
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Disposition": `attachment; filename="${filename}"`,
      // Signed for this agent, derived per request; never a shared cache.
      "Cache-Control": "private, no-store",
    },
  });
}
