"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  BRAND_ASSET_KINDS,
  BRAND_ASSET_LABELS,
  BRAND_ASSET_SPECS,
  BRAND_BUCKET,
  brandAssetPath,
  isAcceptedBrandUploadType,
  MAX_BRAND_UPLOAD_BYTES,
  MAX_BRAND_UPLOAD_MB,
  type BrandAssetKind,
} from "@/lib/brand/assets";
import { BRAND_FONTS, normalizeHexColor } from "@/lib/brand/colors";
import { processBrandAsset } from "@/lib/brand/process";
import { createClient } from "@/lib/supabase/server";

const payload = z.object({
  primaryColor: z.string().regex(/^#[0-9a-f]{6}$/).nullable(),
  secondaryColor: z.string().regex(/^#[0-9a-f]{6}$/).nullable(),
  fontChoice: z.enum(BRAND_FONTS),
});

export type BrandState = { error: string | null; saved: boolean };

/**
 * An empty field clears the colour; a filled one has to be a hex colour. The
 * two cases are told apart here because null and "not a colour" reach the
 * database very differently — one is allowed, the other is a check violation.
 */
function readColor(
  formData: FormData,
  name: string,
): { value: string | null; invalid: boolean } {
  const raw = String(formData.get(name) ?? "").trim();
  if (raw.length === 0) return { value: null, invalid: false };

  const normalized = normalizeHexColor(raw);
  return { value: normalized, invalid: normalized === null };
}

export async function saveBrandKit(
  _previous: BrandState,
  formData: FormData,
): Promise<BrandState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") {
    return { error: "Oturumunuzun süresi doldu. Tekrar giriş yapın.", saved: false };
  }

  const primary = readColor(formData, "primaryColor");
  const secondary = readColor(formData, "secondaryColor");
  if (primary.invalid || secondary.invalid) {
    return { error: "Renkler onaltılık kod olmalı, örneğin #1f4ed8.", saved: false };
  }

  const parsed = payload.safeParse({
    primaryColor: primary.value,
    secondaryColor: secondary.value,
    fontChoice: formData.get("fontChoice"),
  });

  if (!parsed.success) {
    return { error: "Girdiğiniz bilgileri kontrol edin.", saved: false };
  }

  // An empty file input still posts a File, with size 0. That is the normal
  // case — someone changing only their colours leaves both pickers alone — so
  // it means "keep what is stored", not "clear it".
  const uploadedPaths: Partial<Record<BrandAssetKind, string>> = {};

  for (const kind of BRAND_ASSET_KINDS) {
    const file = formData.get(kind);
    if (!(file instanceof File) || file.size === 0) continue;

    if (file.size > MAX_BRAND_UPLOAD_BYTES) {
      return {
        error:
          `${BRAND_ASSET_LABELS[kind]} dosyası ` +
          `${MAX_BRAND_UPLOAD_MB} MB sınırını aşıyor. Daha küçük bir ` +
          `dosya seçin.`,
        saved: false,
      };
    }

    if (!isAcceptedBrandUploadType(file.type)) {
      return {
        error: `${BRAND_ASSET_LABELS[kind]} dosyası PNG, JPEG veya WebP değil.`,
        saved: false,
      };
    }

    let bytes: Uint8Array;
    try {
      bytes = await processBrandAsset(kind, await file.arrayBuffer());
    } catch {
      // A file can carry the right MIME type and still not decode.
      return {
        error:
          `${BRAND_ASSET_LABELS[kind]} dosyası okunamadı. PNG veya JPEG deneyin.`,
        saved: false,
      };
    }

    const path = brandAssetPath(userId, kind);
    const { error: uploadError } = await supabase.storage
      .from(BRAND_BUCKET)
      .upload(path, bytes, {
        contentType: BRAND_ASSET_SPECS[kind].contentType,
        // The path never changes, so an upload of a replacement has to be
        // allowed to overwrite. Signed URLs are minted per request, which is
        // what keeps a replaced image from being served from cache.
        upsert: true,
        cacheControl: "60",
      });

    if (uploadError) {
      return { error: "Görsel yüklenemedi. Tekrar deneyin.", saved: false };
    }

    uploadedPaths[kind] = path;
  }

  // Columns left out of an upsert keep their stored value, which is what makes
  // "change my colours" leave an existing logo alone.
  const { error } = await supabase.from("brand_kits").upsert(
    {
      agent_id: userId,
      primary_color: parsed.data.primaryColor,
      secondary_color: parsed.data.secondaryColor,
      font_choice: parsed.data.fontChoice,
      ...(uploadedPaths.logo ? { logo_path: uploadedPaths.logo } : {}),
      ...(uploadedPaths.headshot
        ? { headshot_path: uploadedPaths.headshot }
        : {}),
    },
    { onConflict: "agent_id" },
  );

  if (error) {
    return { error: "Kaydedilemedi. Tekrar deneyin.", saved: false };
  }

  revalidatePath("/brand");
  return { error: null, saved: true };
}
