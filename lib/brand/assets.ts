/**
 * Where brand images live and what shape they are stored in.
 *
 * Pure module: the client form reads the limits to show them, the server
 * action enforces them, and neither one has to restate the numbers.
 */

/** Private bucket created in migration 0003. */
export const BRAND_BUCKET = "brand-assets";

export type BrandAssetKind = "logo" | "headshot";

export const BRAND_ASSET_KINDS = ["logo", "headshot"] as const;

/**
 * What the agent calls each one. The same words the form uses, so an error
 * about an upload names the field the agent was looking at.
 *
 * The names are chosen to need no suffix in a sentence (section 8): a message
 * says "Logo için..." or "${label} okunamadı", never "Logo'yu".
 */
export const BRAND_ASSET_LABELS: Readonly<Record<BrandAssetKind, string>> = {
  logo: "Logo",
  headshot: "Vesikalık fotoğraf",
};

export type BrandAssetSpec = {
  /** Longest edge after a proportional resize, in pixels. */
  maxEdge: number;
  format: "png" | "jpeg";
  contentType: string;
  extension: string;
};

/**
 * Output formats are chosen for where these files end up, which is a PDF
 * flyer (phase 3) as much as a web page:
 *
 * - logo as PNG, because a logo usually carries a transparent background and
 *   JPEG would fill it with white.
 * - headshot as JPEG, because it is a photograph with nothing to keep
 *   transparent and PNG would store it several times larger.
 *
 * Both are formats a PDF renderer can embed directly. WebP is accepted on the
 * way in and converted, since it is neither reliably embeddable nor worth a
 * third branch downstream.
 */
export const BRAND_ASSET_SPECS: Readonly<Record<BrandAssetKind, BrandAssetSpec>> =
  {
    logo: {
      maxEdge: 1024,
      format: "png",
      contentType: "image/png",
      extension: "png",
    },
    headshot: {
      maxEdge: 800,
      format: "jpeg",
      contentType: "image/jpeg",
      extension: "jpg",
    },
  };

/**
 * Cap on the file picked in the browser, not on what gets stored — the stored
 * object is always the resized output, which is far smaller.
 *
 * This was 8 MB, chosen to match the bucket limit in migration 0003 and the
 * server action body limit in next.config.ts. It missed the limit that
 * actually decides: the hosting platform refuses a function request body over
 * 4.5 MB with a 413, before this code runs. The logo and the headshot are
 * posted by the same form, in one body, so the cap has to be per file AND
 * leave room for both — hence 2 and not 4. The bucket limit stays where it
 * is; a ceiling nothing can reach costs nothing.
 */
export const MAX_BRAND_UPLOAD_MB = 2;
export const MAX_BRAND_UPLOAD_BYTES = MAX_BRAND_UPLOAD_MB * 1024 * 1024;

export const ACCEPTED_BRAND_UPLOAD_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export function isAcceptedBrandUploadType(type: string): boolean {
  return (ACCEPTED_BRAND_UPLOAD_TYPES as readonly string[]).includes(type);
}

/**
 * One deterministic path per agent per kind, so replacing a logo overwrites
 * the old object instead of leaving it behind. The first segment is the agent
 * id because the storage policies in migration 0003 authorise on exactly that.
 */
export function brandAssetPath(agentId: string, kind: BrandAssetKind): string {
  return `${agentId}/${kind}.${BRAND_ASSET_SPECS[kind].extension}`;
}
