/* eslint-disable jsx-a11y/alt-text -- The Image here is @react-pdf/renderer’s,
   not the DOM one. A PDF has no alt text and the component rejects the prop;
   the rule cannot tell the two apart by name alone. */
import "server-only";

import { join } from "node:path";

import {
  Document,
  Font,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";

import {
  BODY_LIMIT,
  bodyExcerpt,
  visibleFeatures,
  type FlyerContent,
  type FlyerTemplate,
} from "./flyer-data";

/**
 * The printed one-pager (section 11, phase 3).
 *
 * Two templates because agents use flyers two ways: one to hand out at a
 * viewing, where a large photograph does the work, and one to leave on a table,
 * where somebody reads it. The same content fills both.
 *
 * Marketing material, so branding belongs here — K5's ban on overlays is about
 * the portal photo set, not about a document the agent prints themselves. The
 * photograph used is the marketing rendering, which already carries the staging
 * label where K6 requires one.
 */

export type FlyerBrand = {
  primary: string;
  secondary: string;
  font: "sans" | "serif" | "mono";
};

export type FlyerImages = {
  /** Front exterior from the marketing set. */
  photo: Buffer | null;
  logo: Buffer | null;
  headshot: Buffer | null;
};

/**
 * Three embedded faces, one per family in brand_kits.font_choice.
 *
 * This used to use the fonts a PDF carries for free — Helvetica, Times,
 * Courier — and those cannot write Turkish. Their encoding is Latin-1, which
 * has ç, ö and ü but not İ, ı, ş or ğ, and no ₺ at all. A real flyer came out
 * reading "0stanbul", "odal1", "olu_uyor" and "º500.000": the characters were
 * not wrong, they were absent, and the viewer substituted whatever sat at that
 * byte. Nothing in the product is more public than a printed one-pager an
 * agent hands to a buyer, so this is the one place mangled Turkish costs the
 * most (section 8).
 *
 * Noto, under the SIL Open Font License, shipped in ./fonts with its licence.
 * Checked face by face for İ ı ş ğ Ş Ğ ₺ ² before being committed. The files
 * are read at render time, so next.config.ts traces this directory into the
 * deployment the same way it traces the prompts — without that the build
 * succeeds and every flyer fails in production.
 */
const FONT_DIRECTORY = join(process.cwd(), "lib", "render", "fonts");

const FONT_FAMILY: Readonly<Record<FlyerBrand["font"], string>> = {
  sans: "Noto Sans",
  serif: "Noto Serif",
  mono: "Noto Sans Mono",
};

const FONT_BOLD: Readonly<Record<FlyerBrand["font"], string>> = {
  sans: "Noto Sans Bold",
  serif: "Noto Serif Bold",
  mono: "Noto Sans Mono Bold",
};

/**
 * Registered as six one-weight families rather than three two-weight ones.
 * The styles name a family per run, and a bold family is one lookup where
 * `fontWeight` on a registered family is a resolution step that silently
 * falls back to the regular face when it misses.
 *
 * Registration is global to the renderer and must not be repeated, so the
 * flag makes the first render do it and every later one skip it. It is not
 * done at module load: reading six files from disk is work a module that may
 * only be imported for its types should not do.
 */
let fontsRegistered = false;

function registerFonts(): void {
  if (fontsRegistered) return;

  const faces: readonly [string, string][] = [
    ["Noto Sans", "NotoSans-Regular.ttf"],
    ["Noto Sans Bold", "NotoSans-Bold.ttf"],
    ["Noto Serif", "NotoSerif-Regular.ttf"],
    ["Noto Serif Bold", "NotoSerif-Bold.ttf"],
    ["Noto Sans Mono", "NotoSansMono-Regular.ttf"],
    ["Noto Sans Mono Bold", "NotoSansMono-Bold.ttf"],
  ];

  for (const [family, file] of faces) {
    Font.register({ family, src: join(FONT_DIRECTORY, file) });
  }

  // Noto carries the glyphs; what breaks a Turkish line now is react-pdf's
  // own hyphenation, which splits words at points Turkish does not hyphenate.
  Font.registerHyphenationCallback((word) => [word]);

  fontsRegistered = true;
}

/** Used when the agent has not set a brand kit. Neutral, not a guess at theirs. */
export const DEFAULT_BRAND: FlyerBrand = {
  primary: "#1f2937",
  secondary: "#6b7280",
  font: "sans",
};

function styles(brand: FlyerBrand) {
  const family = FONT_FAMILY[brand.font];
  const bold = FONT_BOLD[brand.font];

  // Every text style names its family outright rather than leaning on the
  // page's. Inheritance mostly works, and "mostly" is the problem: one style
  // that missed it put a /BaseFont /Helvetica /Encoding /WinAnsiEncoding
  // object back in the file, and that object is Latin-1 — the single line it
  // drew would have come out as "0stanbul" again while the rest of the page
  // looked right. Naming it is cheap; finding it by eye is not.
  return StyleSheet.create({
    page: {
      fontFamily: family,
      fontSize: 10,
      color: "#111827",
      paddingBottom: 0,
    },
    accentBar: { height: 8, backgroundColor: brand.primary },
    section: { paddingHorizontal: 36 },
    hero: { width: "100%", objectFit: "cover" },
    address: { fontFamily: bold, fontSize: 22, color: brand.primary },
    addressLine: { fontFamily: family, fontSize: 11, color: brand.secondary, marginTop: 2 },
    price: { fontFamily: bold, fontSize: 20, color: brand.primary },
    headline: { fontFamily: family, fontSize: 12, lineHeight: 1.5, marginTop: 12 },
    body: { fontFamily: family, fontSize: 10, lineHeight: 1.6, marginTop: 8, color: "#374151" },
    specRow: { flexDirection: "row", flexWrap: "wrap", marginTop: 14, gap: 6 },
    spec: {
      borderWidth: 1,
      borderColor: "#e5e7eb",
      borderRadius: 3,
      paddingVertical: 5,
      paddingHorizontal: 8,
    },
    specLabel: { fontFamily: family, fontSize: 7, color: brand.secondary, textTransform: "uppercase" },
    specValue: { fontFamily: bold, fontSize: 11, marginTop: 1 },
    heading: {
      fontFamily: bold,
      fontSize: 9,
      color: brand.secondary,
      textTransform: "uppercase",
      letterSpacing: 0.6,
      marginTop: 16,
      marginBottom: 6,
    },
    featureGrid: { flexDirection: "row", flexWrap: "wrap" },
    feature: { fontFamily: family, width: "50%", fontSize: 9.5, paddingRight: 8, marginBottom: 3 },
    footer: {
      marginTop: "auto",
      borderTopWidth: 1,
      borderTopColor: "#e5e7eb",
      paddingTop: 10,
      paddingHorizontal: 36,
      paddingBottom: 24,
    },
    agentRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    headshot: { width: 38, height: 38, borderRadius: 19, objectFit: "cover" },
    // 26pt on an A4 page read as a stamp — the first real flyer came back
    // with an unreadable logo. 44 is about the height of the three lines of
    // agent detail beside it, and objectFit keeps a wide logo from stretching.
    logo: { height: 44, maxWidth: 160, objectFit: "contain" },
    agentName: { fontFamily: bold, fontSize: 11 },
    agentPhone: { fontFamily: family, fontSize: 9.5, color: brand.secondary, marginTop: 1 },
    notice: { fontFamily: family, fontSize: 7.5, color: brand.secondary, marginTop: 8, lineHeight: 1.4 },
    disclosure: { fontFamily: family, fontSize: 7, color: "#6b7280", marginTop: 6, lineHeight: 1.4 },
  });
}

function Footer({
  content,
  images,
  sheet,
}: {
  content: FlyerContent;
  images: FlyerImages;
  sheet: ReturnType<typeof styles>;
}) {
  return (
    <View style={sheet.footer}>
      <View style={sheet.agentRow}>
        {images.headshot && <Image style={sheet.headshot} src={images.headshot} />}
        <View style={{ flexGrow: 1 }}>
          <Text style={sheet.agentName}>{content.agent.name}</Text>
          {content.agent.phone && (
            <Text style={sheet.agentPhone}>{content.agent.phone}</Text>
          )}
        </View>
        {images.logo && <Image style={sheet.logo} src={images.logo} />}
      </View>

      {/* K6: printed wherever the staged photographs appear. */}
      {content.stagedNotice && (
        <Text style={sheet.notice}>{content.stagedNotice}</Text>
      )}

      {/* K7: verbatim, never rewritten. */}
      <Text style={sheet.disclosure}>{content.disclosureBlock}</Text>
    </View>
  );
}

function Specs({
  content,
  sheet,
}: {
  content: FlyerContent;
  sheet: ReturnType<typeof styles>;
}) {
  if (content.specs.length === 0) return null;

  return (
    <View style={sheet.specRow}>
      {content.specs.map((spec) => (
        <View key={spec.label} style={sheet.spec}>
          <Text style={sheet.specLabel}>{spec.label}</Text>
          <Text style={sheet.specValue}>{spec.value}</Text>
        </View>
      ))}
    </View>
  );
}

function Features({
  content,
  template,
  sheet,
}: {
  content: FlyerContent;
  template: FlyerTemplate;
  sheet: ReturnType<typeof styles>;
}) {
  const features = visibleFeatures(content, template);
  if (features.length === 0) return null;

  return (
    <View>
      <Text style={sheet.heading}>Özellikler</Text>
      <View style={sheet.featureGrid}>
        {features.map((feature) => (
          <Text key={feature} style={sheet.feature}>
            {feature}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** Photo-led: hand this out at a viewing. */
function PhotoTemplate({
  content,
  images,
  sheet,
}: {
  content: FlyerContent;
  images: FlyerImages;
  sheet: ReturnType<typeof styles>;
}) {
  return (
    <Page size="A4" style={sheet.page}>
      <View style={sheet.accentBar} />

      {images.photo && <Image style={[sheet.hero, { height: 288 }]} src={images.photo} />}

      <View style={[sheet.section, { paddingTop: 20 }]}>
        <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
          {/*
            flexBasis 0 + flexShrink 1: a Turkish address runs long
            ("Caferağa Mah., Moda Cad. No: 148, Daire 7") and with flexGrow
            alone the column kept its content width and the price printed on
            top of it. Shrinking lets the heading wrap instead.
          */}
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, paddingRight: 12 }}>
            {content.addressLines.map((line, index) =>
              index === 0 ? (
                <Text key={line} style={sheet.address}>
                  {line}
                </Text>
              ) : (
                <Text key={line} style={sheet.addressLine}>
                  {line}
                </Text>
              ),
            )}
          </View>
          {content.price && (
            <Text style={[sheet.price, { flexShrink: 0 }]}>{content.price}</Text>
          )}
        </View>

        <Text style={sheet.headline}>{content.headline}</Text>
        <Specs content={content} sheet={sheet} />
        {content.body && (
          <Text style={sheet.body}>{bodyExcerpt(content.body, BODY_LIMIT.photo)}</Text>
        )}
        <Features content={content} template="photo" sheet={sheet} />
      </View>

      <Footer content={content} images={images} sheet={sheet} />
    </Page>
  );
}

/** Detail-led: leave this on a table for someone to read. */
function DetailTemplate({
  content,
  images,
  sheet,
}: {
  content: FlyerContent;
  images: FlyerImages;
  sheet: ReturnType<typeof styles>;
}) {
  return (
    <Page size="A4" style={sheet.page}>
      <View style={sheet.accentBar} />

      <View style={[sheet.section, { paddingTop: 26 }]}>
        <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
          {/*
            flexBasis 0 + flexShrink 1: a Turkish address runs long
            ("Caferağa Mah., Moda Cad. No: 148, Daire 7") and with flexGrow
            alone the column kept its content width and the price printed on
            top of it. Shrinking lets the heading wrap instead.
          */}
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, paddingRight: 12 }}>
            {content.addressLines.map((line, index) =>
              index === 0 ? (
                <Text key={line} style={sheet.address}>
                  {line}
                </Text>
              ) : (
                <Text key={line} style={sheet.addressLine}>
                  {line}
                </Text>
              ),
            )}
          </View>
          {content.price && (
            <Text style={[sheet.price, { flexShrink: 0 }]}>{content.price}</Text>
          )}
        </View>

        <Specs content={content} sheet={sheet} />
      </View>

      {images.photo && (
        <Image style={[sheet.hero, { height: 200, marginTop: 20 }]} src={images.photo} />
      )}

      <View style={[sheet.section, { paddingTop: 18 }]}>
        <Text style={sheet.headline}>{content.headline}</Text>
        {content.body && (
          <Text style={sheet.body}>{bodyExcerpt(content.body, BODY_LIMIT.detail)}</Text>
        )}
        <Features content={content} template="detail" sheet={sheet} />
      </View>

      <Footer content={content} images={images} sheet={sheet} />
    </Page>
  );
}

export async function renderFlyer(
  template: FlyerTemplate,
  content: FlyerContent,
  brand: FlyerBrand,
  images: FlyerImages,
): Promise<Buffer> {
  registerFonts();
  const sheet = styles(brand);

  return renderToBuffer(
    <Document
      title={content.addressLines[0] ?? "Mülk"}
      author={content.agent.name}
    >
      {template === "photo" ? (
        <PhotoTemplate content={content} images={images} sheet={sheet} />
      ) : (
        <DetailTemplate content={content} images={images} sheet={sheet} />
      )}
    </Document>,
  );
}
