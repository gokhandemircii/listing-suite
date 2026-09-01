/* eslint-disable jsx-a11y/alt-text -- The Image here is @react-pdf/renderer’s,
   not the DOM one. A PDF has no alt text and the component rejects the prop;
   the rule cannot tell the two apart by name alone. */
import "server-only";

import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";

import {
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
 * The three faces react-pdf ships with. brand_kits.font_choice stores a family
 * rather than a font name for exactly this reason: these are the only ones a
 * PDF can be built from without embedding a file we do not have.
 */
const FONT_FAMILY: Readonly<Record<FlyerBrand["font"], string>> = {
  sans: "Helvetica",
  serif: "Times-Roman",
  mono: "Courier",
};

const FONT_BOLD: Readonly<Record<FlyerBrand["font"], string>> = {
  sans: "Helvetica-Bold",
  serif: "Times-Bold",
  mono: "Courier-Bold",
};

/** Used when the agent has not set a brand kit. Neutral, not a guess at theirs. */
export const DEFAULT_BRAND: FlyerBrand = {
  primary: "#1f2937",
  secondary: "#6b7280",
  font: "sans",
};

function styles(brand: FlyerBrand) {
  const family = FONT_FAMILY[brand.font];
  const bold = FONT_BOLD[brand.font];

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
    addressLine: { fontSize: 11, color: brand.secondary, marginTop: 2 },
    price: { fontFamily: bold, fontSize: 20, color: brand.primary },
    headline: { fontSize: 12, lineHeight: 1.5, marginTop: 12 },
    body: { fontSize: 10, lineHeight: 1.6, marginTop: 8, color: "#374151" },
    specRow: { flexDirection: "row", flexWrap: "wrap", marginTop: 14, gap: 6 },
    spec: {
      borderWidth: 1,
      borderColor: "#e5e7eb",
      borderRadius: 3,
      paddingVertical: 5,
      paddingHorizontal: 8,
    },
    specLabel: { fontSize: 7, color: brand.secondary, textTransform: "uppercase" },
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
    feature: { width: "50%", fontSize: 9.5, paddingRight: 8, marginBottom: 3 },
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
    logo: { height: 26, objectFit: "contain" },
    agentName: { fontFamily: bold, fontSize: 11 },
    agentPhone: { fontSize: 9.5, color: brand.secondary, marginTop: 1 },
    notice: { fontSize: 7.5, color: brand.secondary, marginTop: 8, lineHeight: 1.4 },
    disclosure: { fontSize: 7, color: "#6b7280", marginTop: 6, lineHeight: 1.4 },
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
      <Text style={sheet.heading}>Features</Text>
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

      {images.photo && <Image style={[sheet.hero, { height: 330 }]} src={images.photo} />}

      <View style={[sheet.section, { paddingTop: 20 }]}>
        <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
          <View style={{ flexGrow: 1, paddingRight: 12 }}>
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
          {content.price && <Text style={sheet.price}>{content.price}</Text>}
        </View>

        <Text style={sheet.headline}>{content.headline}</Text>
        <Specs content={content} sheet={sheet} />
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
          <View style={{ flexGrow: 1, paddingRight: 12 }}>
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
          {content.price && <Text style={sheet.price}>{content.price}</Text>}
        </View>

        <Specs content={content} sheet={sheet} />
      </View>

      {images.photo && (
        <Image style={[sheet.hero, { height: 200, marginTop: 20 }]} src={images.photo} />
      )}

      <View style={[sheet.section, { paddingTop: 18 }]}>
        <Text style={sheet.headline}>{content.headline}</Text>
        {content.body && <Text style={sheet.body}>{content.body}</Text>}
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
  const sheet = styles(brand);

  return renderToBuffer(
    <Document
      title={content.addressLines[0] ?? "Property"}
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
