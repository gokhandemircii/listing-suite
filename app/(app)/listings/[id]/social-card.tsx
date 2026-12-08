"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  SOCIAL_FORMATS,
  coverRect,
  readableInk,
  socialFileName,
  socialFormat,
  type SocialCardContent,
  type SocialFormat,
} from "@/lib/render/social-card";

const PAD = 64;

type PhotoChoice = { id: string; label: string };

/**
 * The listing as a picture, drawn in the browser.
 *
 * Everything on it comes from the listing (K2): nothing is written here that
 * the agent did not enter, and the photograph is the marketing rendering —
 * the same bytes the marketing download serves, so a staged room arrives
 * with its label already burned in (K6) and the stored file is untouched
 * (K1).
 */
export function SocialCard({
  listingId,
  slug,
  content,
  photos,
  brandColor,
  hasLogo,
}: {
  listingId: string;
  slug: string;
  content: SocialCardContent;
  /** Marketing-set order: the front exterior is first (K5). */
  photos: readonly PhotoChoice[];
  brandColor: string;
  hasLogo: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [format, setFormat] = useState<SocialFormat>("square");
  const [photoId, setPhotoId] = useState(photos[0]?.id ?? "");
  const [drawing, setDrawing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const draw = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || photoId === "") return;

    const { width, height } = socialFormat(format);
    canvas.width = width;
    canvas.height = height;

    // The webfont has to be in before anything is measured: a canvas that
    // draws while the fallback is still active lays the text out twice and
    // keeps the first measurements. Awaited before the first setState as
    // well, which keeps this effect from re-rendering synchronously.
    await document.fonts.ready;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setError("Tarayıcınız görsel çizemedi.");
      return;
    }

    setDrawing(true);
    setError(null);

    try {

      // Canvas does not resolve CSS variables, and `var(--font-geist-sans)`
      // in a font string is silently dropped — the card would then be set in
      // whatever the system calls "sans-serif", which is the same class of
      // bug as the flyer's missing İ (section 3). Read the resolved stack off
      // the document, where next/font has already written the real family.
      const sans = getComputedStyle(document.body).fontFamily || "sans-serif";

      const photo = await loadImage(
        `/api/export/photo?listing=${listingId}&photo=${photoId}&set=marketing&inline=1`,
      );
      const logo = hasLogo
        ? await loadImage("/api/export/brand-logo").catch(() => null)
        : null;

      const ink = readableInk(brandColor);
      const bandHeight = measureBand(ctx, content, width, format, sans);
      const photoHeight = height - bandHeight;

      const rect = coverRect(
        { width: photo.naturalWidth, height: photo.naturalHeight },
        { width, height: photoHeight },
      );
      ctx.drawImage(photo, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, width, photoHeight);

      ctx.fillStyle = brandColor;
      ctx.fillRect(0, photoHeight, width, bandHeight);

      drawBand(ctx, content, {
        width,
        top: photoHeight,
        height: bandHeight,
        ink,
        format,
        logo,
        sans,
      });
    } catch {
      // The photograph is the only thing here that can fail, and it fails
      // the same way every time: the session went stale in another tab.
      setError("Fotoğraf okunamadı. Sayfayı yenileyip tekrar deneyin.");
    } finally {
      setDrawing(false);
    }
  }, [brandColor, content, format, hasLogo, listingId, photoId]);

  useEffect(() => {
    // Scheduled rather than run inline. Changing the format and then the
    // photograph would otherwise start two draws, and the slower one would
    // land last; this also keeps the effect from setting state during the
    // render that started it.
    const timer = setTimeout(() => {
      void draw();
    }, 0);
    return () => clearTimeout(timer);
  }, [draw]);

  function download() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) {
        setError("Görsel kaydedilemedi.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = socialFileName(slug, format);
      link.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  }

  if (photos.length === 0) {
    return (
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Sosyal medya görseli</h2>
        <p className="ui-sub max-w-prose">
          Instagram gönderisi ya da hikâyesi için hazır görsel. Önce en az bir
          fotoğraf yükleyin.
        </p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-medium">Sosyal medya görseli</h2>
        <p className="ui-sub mt-1 max-w-prose">
          Fotoğraf pazarlama setinden geliyor; fiyat, konum ve iletişim
          bilgileri ilanın kendisinden. İndirip olduğu gibi paylaşabilirsiniz.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="ui-label">Boyut</span>
          <select
            value={format}
            onChange={(event) => setFormat(event.target.value as SocialFormat)}
            className="ui-field h-10 w-auto pr-8"
          >
            {SOCIAL_FORMATS.map((option) => (
              <option key={option.slug} value={option.slug}>
                {option.label} ({option.width}×{option.height})
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="ui-label">Fotoğraf</span>
          <select
            value={photoId}
            onChange={(event) => setPhotoId(event.target.value)}
            className="ui-field h-10 w-auto pr-8"
          >
            {photos.map((photo, index) => (
              <option key={photo.id} value={photo.id}>
                {index + 1}. {photo.label}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={download}
          disabled={drawing}
          className="btn btn-primary h-10"
        >
          {drawing ? "Hazırlanıyor…" : "PNG indir"}
        </button>
      </div>

      {error && (
        <p role="alert" className="ui-error">
          {error}
        </p>
      )}

      <canvas
        ref={canvasRef}
        aria-label="Sosyal medya görseli önizlemesi"
        className="w-full max-w-sm rounded-lg border border-line"
      />
    </section>
  );
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(src));
    image.src = src;
  });
}

/** Wraps to the given width and returns the lines, longest-fit first. */
function wrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line === "" ? word : `${line} ${word}`;
      if (ctx.measureText(candidate).width > maxWidth && line !== "") {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    lines.push(line);
  }
  return lines.filter((line) => line !== "");
}

const DISCLOSURE_SIZE = 20;

/**
 * How tall the band has to be.
 *
 * Measured rather than fixed, because K7's block is whatever the agent
 * entered — a trade name and a licence number on one line, or four lines
 * with a MERSİS number. A fixed band would either waste a third of a square
 * card or cut a licence number in half, and a cut licence number is worse
 * than no card.
 */
function measureBand(
  ctx: CanvasRenderingContext2D,
  content: SocialCardContent,
  width: number,
  format: SocialFormat,
  sans: string,
): number {
  ctx.font = `${DISCLOSURE_SIZE}px ${sans}`;
  const disclosureLines = wrap(ctx, content.disclosure, width - PAD * 2).length;

  const base = format === "story" ? 470 : 420;
  return base + disclosureLines * (DISCLOSURE_SIZE + 6);
}

function drawBand(
  ctx: CanvasRenderingContext2D,
  content: SocialCardContent,
  layout: {
    width: number;
    top: number;
    height: number;
    ink: string;
    format: SocialFormat;
    logo: HTMLImageElement | null;
    sans: string;
  },
): void {
  const { width, top, ink, logo, sans } = layout;
  let y = top + PAD;

  ctx.textBaseline = "top";
  ctx.fillStyle = ink;

  // The register, set like the eyebrows the rest of the product uses.
  ctx.globalAlpha = 0.75;
  ctx.font = `600 26px ${sans}`;
  ctx.fillText(content.kind.toLocaleUpperCase("tr"), PAD, y);
  ctx.globalAlpha = 1;
  y += 46;

  if (content.price !== "") {
    ctx.font = `700 76px ${sans}`;
    ctx.fillText(content.price, PAD, y);
    y += 96;
  }

  if (content.place !== "") {
    ctx.font = `400 36px ${sans}`;
    ctx.fillText(content.place, PAD, y);
    y += 52;
  }

  if (content.specs.length > 0) {
    ctx.globalAlpha = 0.8;
    ctx.font = `400 30px ${sans}`;
    ctx.fillText(content.specs.join("  ·  "), PAD, y);
    ctx.globalAlpha = 1;
    y += 54;
  }

  ctx.globalAlpha = 0.3;
  ctx.fillRect(PAD, y, width - PAD * 2, 1);
  ctx.globalAlpha = 1;
  y += 26;

  const contact = [content.agentName, content.agentPhone]
    .filter((part): part is string => Boolean(part))
    .join("  ·  ");
  ctx.font = `500 28px ${sans}`;
  ctx.fillText(contact, PAD, y);
  y += 44;

  // K7, as entered. Small, because it is a notice rather than a headline —
  // but whole, because a licence number is only a licence number in full.
  ctx.globalAlpha = 0.7;
  ctx.font = `${DISCLOSURE_SIZE}px ${sans}`;
  for (const line of wrap(ctx, content.disclosure, width - PAD * 2)) {
    ctx.fillText(line, PAD, y);
    y += DISCLOSURE_SIZE + 6;
  }
  ctx.globalAlpha = 1;

  if (logo) {
    // Right-hand side, against the price. Scaled by height so a wide
    // wordmark and a square mark both sit on the same line.
    const logoHeight = 72;
    const ratio = logo.naturalWidth / Math.max(logo.naturalHeight, 1);
    const logoWidth = Math.min(logoHeight * ratio, 320);
    ctx.drawImage(
      logo,
      width - PAD - logoWidth,
      top + PAD,
      logoWidth,
      logoHeight,
    );
  }
}
