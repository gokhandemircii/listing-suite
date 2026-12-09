import { type NextRequest } from "next/server";

import { loadListingContext } from "@/lib/ai/load-context";
import { readOutputContent } from "@/lib/ai/outputs";
import { BRAND_BUCKET } from "@/lib/brand/assets";
import { isBrandFont } from "@/lib/brand/colors";
import { photoFileName } from "@/lib/photos/label";
import { renderMarketingPhoto, renderPortalPhoto } from "@/lib/photos/render";
import { orderPhotos, type PhotoForSet } from "@/lib/photos/sets";
import { PHOTO_BUCKET } from "@/lib/photos/upload-limits";
import { flyerContent, type FlyerTemplate } from "@/lib/render/flyer-data";
import { DEFAULT_BRAND, renderFlyer, type FlyerBrand } from "@/lib/render/flyer";
import { createClient } from "@/lib/supabase/server";
import { foldTr } from "@/lib/text/turkish";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Downloads: photo sets (section 7.4) and the printed flyer.
 *
 * Authorisation is RLS rather than a check written here. Every query runs as
 * the signed-in agent, so a listing belonging to someone else simply does not
 * come back and there is no ownership test to forget.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ type: string }> },
) {
  const { type } = await params;

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") {
    return new Response("Unauthorized", { status: 401 });
  }

  const url = new URL(request.url);

  // Dispatched before the listing check: the brand kit belongs to the agent,
  // not to a listing, and asking for one would have been a parameter that
  // changes nothing.
  if (type === "brand-logo") return exportBrandLogo(supabase, userId);

  const listingId = url.searchParams.get("listing") ?? "";
  if (listingId === "") return new Response("Geçersiz istek", { status: 400 });

  if (type === "photo") return exportPhoto(supabase, url, listingId);
  if (type === "flyer") return exportFlyer(supabase, url, listingId, userId);

  return new Response("Bulunamadı", { status: 404 });
}

async function loadOrderedPhotos(
  supabase: ServerClient,
  listingId: string,
): Promise<PhotoForSet[]> {
  const { data } = await supabase
    .from("listing_photos")
    .select(
      "id, storage_path, sort_order, created_at, is_front_exterior, third_party_virtually_staged, room_label",
    )
    .eq("listing_id", listingId);

  return orderPhotos(
    (data ?? []).map((row) => ({
      id: row.id,
      storagePath: row.storage_path,
      sortOrder: row.sort_order,
      createdAt: row.created_at,
      isFrontExterior: row.is_front_exterior,
      isVirtuallyStaged: row.third_party_virtually_staged,
      roomLabel: row.room_label,
    })),
  );
}

async function downloadBytes(
  supabase: ServerClient,
  bucket: string,
  path: string,
): Promise<Uint8Array | null> {
  const { data, error } = await supabase.storage.from(bucket).download(path);
  if (error || !data) return null;
  return new Uint8Array(await data.arrayBuffer());
}

async function exportPhoto(
  supabase: ServerClient,
  url: URL,
  listingId: string,
): Promise<Response> {
  const photoId = url.searchParams.get("photo") ?? "";
  const set = url.searchParams.get("set");

  if (photoId === "" || (set !== "portal" && set !== "marketing")) {
    return new Response("Geçersiz istek", { status: 400 });
  }

  const ordered = await loadOrderedPhotos(supabase, listingId);
  const position = ordered.findIndex((photo) => photo.id === photoId);
  const photo = ordered[position];
  if (!photo) return new Response("Bulunamadı", { status: 404 });

  const stored = await downloadBytes(supabase, PHOTO_BUCKET, photo.storagePath);
  if (!stored) return new Response("Bulunamadı", { status: 404 });

  let bytes: Uint8Array;
  try {
    bytes =
      set === "portal"
        ? renderPortalPhoto(stored)
        : await renderMarketingPhoto(stored, photo.isVirtuallyStaged);
  } catch (cause) {
    console.error(`[export] could not render ${set} photo: ${String(cause)}`);
    return new Response("Fotoğraf hazırlanamadı", { status: 500 });
  }

  // The set's order decides the name, so a folder of downloads sorts the way
  // the set does — front exterior first (K5).
  const filename = photoFileName(set, position + 1, photo.roomLabel);

  // The social card draws this photograph onto a canvas, and a canvas that
  // has drawn another origin's pixels refuses to hand them back. Served from
  // our own origin it is not another origin — but it has to arrive as an
  // image rather than as a download, so the card asks for it inline.
  const inline = url.searchParams.get("inline") === "1";

  return new Response(bytes as unknown as BodyInit, {
    headers: {
      "Content-Type": "image/jpeg",
      ...(inline
        ? {}
        : { "Content-Disposition": `attachment; filename="${filename}"` }),
      "Cache-Control": "private, no-store",
    },
  });
}

/**
 * The agent's own logo, through our origin.
 *
 * Storage would serve it too, from a signed URL — but a canvas that has drawn
 * a pixel from another origin will not export itself, and the whole point of
 * the card is the exported PNG. RLS is not what guards this one: the brand
 * kit is read by the signed-in agent's own id, so there is no other agent's
 * logo to ask for.
 */
async function exportBrandLogo(
  supabase: ServerClient,
  userId: string,
): Promise<Response> {
  const { data: kit } = await supabase
    .from("brand_kits")
    .select("logo_path")
    .eq("agent_id", userId)
    .maybeSingle();

  if (!kit?.logo_path) return new Response("Bulunamadı", { status: 404 });

  const bytes = await downloadBytes(supabase, BRAND_BUCKET, kit.logo_path);
  if (!bytes) return new Response("Bulunamadı", { status: 404 });

  return new Response(bytes as unknown as BodyInit, {
    headers: {
      // Whatever was uploaded, served as it was stored: this is not a
      // rendering step, and K1 has nothing to say about a logo anyway.
      "Content-Type": kit.logo_path.endsWith(".png") ? "image/png" : "image/jpeg",
      "Cache-Control": "private, no-store",
    },
  });
}

async function exportFlyer(
  supabase: ServerClient,
  url: URL,
  listingId: string,
  userId: string,
): Promise<Response> {
  const requested = url.searchParams.get("template");
  const template: FlyerTemplate = requested === "detail" ? "detail" : "photo";

  // K7 is decided in the context builder: no disclosure block, no output.
  const loaded = await loadListingContext(supabase, listingId, userId);
  if (!loaded.ok) {
    return new Response(
      loaded.reason === "missing_disclosure"
        ? "Dışa aktarmadan önce zorunlu bilgi bloğunuzu tanımlayın."
        : "Bulunamadı",
      { status: loaded.reason === "missing_disclosure" ? 409 : 404 },
    );
  }

  const [{ data: assets }, { data: brandKit }, photos] = await Promise.all([
    supabase
      .from("assets")
      .select("type, content, version")
      .eq("listing_id", listingId)
      .in("type", ["listing_description", "short_description"])
      // The flyer is a Turkish document: its labels, its footnotes and the
      // staging notice are all written in Turkish.
      .eq("language", "tr")
      .order("version", { ascending: false }),
    supabase
      .from("brand_kits")
      .select("primary_color, secondary_color, font_choice, logo_path, headshot_path")
      .eq("agent_id", userId)
      .maybeSingle(),
    loadOrderedPhotos(supabase, listingId),
  ]);

  // Newest first, so the first of each type is the current one.
  const newest = new Map<string, string>();
  for (const row of assets ?? []) {
    if (newest.has(row.type)) continue;
    const content = readOutputContent(row.content);
    if (content) newest.set(row.type, content.body);
  }

  const content = flyerContent(loaded.context, {
    description: newest.get("listing_description") ?? null,
    shortDescription: newest.get("short_description") ?? null,
  });

  const brand: FlyerBrand =
    brandKit?.primary_color && brandKit.secondary_color
      ? {
          primary: brandKit.primary_color,
          secondary: brandKit.secondary_color,
          font: isBrandFont(brandKit.font_choice) ? brandKit.font_choice : "sans",
        }
      : DEFAULT_BRAND;

  // The flyer is marketing material, so the photograph is the marketing
  // rendering — it already carries the staging label where K6 requires one.
  const front = photos[0];
  let photo: Buffer | null = null;
  if (front) {
    const stored = await downloadBytes(supabase, PHOTO_BUCKET, front.storagePath);
    if (stored) {
      try {
        photo = Buffer.from(
          await renderMarketingPhoto(stored, front.isVirtuallyStaged),
        );
      } catch (cause) {
        console.error(`[export] flyer photo failed: ${String(cause)}`);
      }
    }
  }

  const [logo, headshot] = await Promise.all([
    brandKit?.logo_path
      ? downloadBytes(supabase, BRAND_BUCKET, brandKit.logo_path)
      : null,
    brandKit?.headshot_path
      ? downloadBytes(supabase, BRAND_BUCKET, brandKit.headshot_path)
      : null,
  ]);

  let pdf: Buffer;
  try {
    pdf = await renderFlyer(template, content, brand, {
      photo,
      logo: logo ? Buffer.from(logo) : null,
      headshot: headshot ? Buffer.from(headshot) : null,
    });
  } catch (cause) {
    console.error(`[export] flyer render failed: ${String(cause)}`);
    return new Response("Broşür oluşturulamadı", { status: 500 });
  }

  // foldTr, because the address is Turkish: a plain toLowerCase() leaves
  // ç, ğ, ı, ö, ş and ü standing, and the next line then replaces each of
  // them with a dash. "Çayyolu" downloaded as "-ayyolu" and "Caferağa Mah."
  // as "cafera-a-mah".
  const slug = foldTr(content.addressLines[0] ?? "listing")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return new Response(pdf as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${slug || "listing"}-${template}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
