import { renderMarketingPhoto } from "@/lib/photos/render";
import { orderPhotos } from "@/lib/photos/sets";
import { PHOTO_BUCKET } from "@/lib/photos/upload-limits";
import { createClient } from "@/lib/supabase/server";

/**
 * The share image for a property page: its lead photo.
 *
 * A stable URL rather than the page's signed photo URLs, because a message or
 * a social post fetches its preview long after a signed URL has expired.
 *
 * A share preview is marketing, so a photo a third party virtually staged
 * carries its label here exactly as it does in the marketing set (K6). The
 * stored original is never changed (K1).
 *
 * Reachable only for a published listing: the anon policies (0011) return
 * nothing for a draft, and nothing here decides otherwise.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: listing } = await supabase
    .from("listings")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (!listing) return new Response("Not found", { status: 404 });

  const { data: rows } = await supabase
    .from("listing_photos")
    .select("id, storage_path, sort_order, created_at, is_front_exterior, third_party_virtually_staged")
    .eq("listing_id", listing.id);

  const [lead] = orderPhotos(
    (rows ?? []).map((row) => ({
      id: row.id,
      storagePath: row.storage_path,
      sortOrder: row.sort_order,
      createdAt: row.created_at,
      isFrontExterior: row.is_front_exterior,
      isVirtuallyStaged: row.third_party_virtually_staged,
      roomLabel: null,
    })),
  );
  if (!lead) return new Response("Not found", { status: 404 });

  const { data: file } = await supabase.storage.from(PHOTO_BUCKET).download(lead.storagePath);
  if (!file) return new Response("Not found", { status: 404 });

  try {
    const stored = new Uint8Array(await file.arrayBuffer());
    const image = await renderMarketingPhoto(stored, lead.isVirtuallyStaged);
    return new Response(Buffer.from(image), {
      headers: {
        "Content-Type": "image/jpeg",
        // Previews are cached by whoever fetched them anyway; an hour here keeps
        // a status change or a new lead photo from lingering much longer.
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (cause) {
    console.error(`[og-image] could not render: ${String(cause)}`);
    return new Response("Could not prepare that image", { status: 500 });
  }
}
