/**
 * The eight text outputs of section 7.2 — everything but the flyer, which is a
 * document rendered from the others rather than written.
 *
 * One place that knows, per output type: what it is called, which prompt writes
 * it, how long it may be, and how the finished text becomes the row stored in
 * assets.content.
 *
 * Every parser keeps `body` — the text exactly as written — alongside whatever
 * structure it pulled out. The chain reviews and repairs a string, so the
 * string has to survive; the structure is for rendering. A parser that failed
 * still returns the body rather than losing the output.
 *
 * Pure module.
 */

export const TEXT_OUTPUT_TYPES = [
  "listing_description",
  "short_description",
  "social_caption",
  "reel_script",
  "email",
  "viewing_invite",
  "landing_page",
  "whatsapp_message",
] as const;

export type TextOutputType = (typeof TEXT_OUTPUT_TYPES)[number];

export type OutputContent = {
  body: string;
  /** social_caption. */
  variants?: string[];
  /** reel_script. */
  beats?: { shot: string; say: string }[];
  /** email. */
  subject?: string;
  /** landing_page. */
  headline?: string;
  opening?: string;
};

export type OutputSpec = {
  type: TextOutputType;
  label: string;
  /** Relative to /lib/ai/prompts. */
  promptFile: string;
  /**
   * The cap on the published field, including what the system appends.
   *
   * Section 7.2 leaves several of these open. A generator still needs a number
   * — the repair round has to know what it is fitting into — so the open ones
   * get a ceiling generous enough never to bite in normal use, chosen to catch
   * a runaway rather than to shape the writing.
   */
  characterLimit: number;
  /** Shown under the heading in the outputs list. */
  hint: string;
  parse: (body: string) => OutputContent;
};

// --- Parsers ------------------------------------------------------------------

function plain(body: string): OutputContent {
  return { body: body.trim() };
}

/** Captions are separated by a line containing exactly three hyphens. */
export function parseCaptions(body: string): OutputContent {
  const variants = body
    .split(/^\s*-{3,}\s*$/m)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);

  return variants.length > 1
    ? { body: body.trim(), variants }
    : { body: body.trim() };
}

/** Beats are SHOT:/SAY: pairs separated by blank lines. */
export function parseReelScript(body: string): OutputContent {
  const beats: { shot: string; say: string }[] = [];

  let shot: string | null = null;
  for (const rawLine of body.split(/\r?\n/)) {
    const line = rawLine.trim();

    const shotMatch = line.match(/^SHOT\s*:\s*(.*)$/i);
    if (shotMatch?.[1] !== undefined) {
      shot = shotMatch[1].trim();
      continue;
    }

    const sayMatch = line.match(/^SAY\s*:\s*(.*)$/i);
    if (sayMatch?.[1] !== undefined && shot !== null) {
      beats.push({ shot, say: sayMatch[1].trim() });
      shot = null;
    }
  }

  return beats.length > 0 ? { body: body.trim(), beats } : { body: body.trim() };
}

/** SUBJECT: on the first line, BODY: on its own line, then the body. */
export function parseEmail(body: string): OutputContent {
  const subjectMatch = body.match(/^\s*SUBJECT\s*:\s*(.+)$/im);
  const subject = subjectMatch?.[1]?.trim();

  const bodyMatch = body.match(/^\s*BODY\s*:\s*\n?([\s\S]*)$/im);
  const text = bodyMatch?.[1]?.trim();

  if (!subject || !text) return { body: body.trim() };

  // The stored body is the email itself, not the envelope the model wrote it
  // in. The subject rides alongside.
  return { body: text, subject };
}

/** HEADLINE / OPENING / DETAIL, each on its own labelled line. */
export function parseLandingPage(body: string): OutputContent {
  const headline = body.match(/^\s*HEADLINE\s*:\s*(.+)$/im)?.[1]?.trim();

  const opening = body
    .match(/^\s*OPENING\s*:\s*\n?([\s\S]*?)(?=^\s*DETAIL\s*:)/im)?.[1]
    ?.trim();

  const detail = body.match(/^\s*DETAIL\s*:\s*\n?([\s\S]*)$/im)?.[1]?.trim();

  if (!headline || !opening || !detail) return { body: body.trim() };

  // The stored body is the page text, not the envelope it arrived in — the
  // opening and the detail, in the order a reader meets them. The headline
  // rides alongside, because the page shows it separately.
  return { body: `${opening}\n\n${detail}`, headline, opening };
}

// --- The table ----------------------------------------------------------------

export const OUTPUT_SPECS: Readonly<Record<TextOutputType, OutputSpec>> = {
  listing_description: {
    type: "listing_description",
    label: "İlan metni",
    promptFile: "generation/listing-description.md",
    // Overridden per listing; section 7.2. This is the ceiling, not the default.
    characterLimit: 4000,
    hint: "Portalın fotoğrafların altında gösterdiği ana metin.",
    parse: plain,
  },
  short_description: {
    type: "short_description",
    label: "Kısa açıklama",
    promptFile: "generation/short-description.md",
    characterLimit: 250,
    hint: "Arama sonuçları listesi için bir iki cümle.",
    parse: plain,
  },
  social_caption: {
    type: "social_caption",
    label: "Sosyal medya metinleri",
    promptFile: "generation/social-caption.md",
    // Instagram's cap, and the lowest of the platforms this targets.
    characterLimit: 2200,
    hint: "Aynı mülke dört farklı açıdan bakış. Birini seçin.",
    parse: parseCaptions,
  },
  reel_script: {
    type: "reel_script",
    label: "Reels senaryosu",
    promptFile: "generation/reel-script.md",
    characterLimit: 4000,
    hint: "Telefonla çekilecek bir gezinti; hangi planın çekileceği yazılı.",
    parse: parseReelScript,
  },
  email: {
    type: "email",
    label: "Yeni ilan e-postası",
    promptFile: "generation/email.md",
    characterLimit: 6000,
    hint: "Zaten listenizde olan kişiler için.",
    parse: parseEmail,
  },
  landing_page: {
    type: "landing_page",
    label: "Mülk sayfası",
    promptFile: "generation/landing-page.md",
    characterLimit: 3000,
    hint: "Tek mülk sayfanızın metni.",
    parse: parseLandingPage,
  },
  whatsapp_message: {
    type: "whatsapp_message",
    label: "WhatsApp mesajı",
    promptFile: "generation/whatsapp-message.md",
    // Short because a chat message is read on a phone, not because any
    // platform says so: WhatsApp's own cap is far above anything this writes.
    // A message that needs scrolling is a message that gets skimmed.
    characterLimit: 700,
    hint: "Tek bir alıcıya doğrudan göndermek için.",
    parse: plain,
  },
  viewing_invite: {
    type: "viewing_invite",
    label: "Görüntüleme daveti",
    promptFile: "generation/viewing-invite.md",
    characterLimit: 2000,
    hint: "Açık ev ya da bireysel gezdirme — pazarınızda hangisi yapılıyorsa.",
    parse: plain,
  },
};

export function isTextOutputType(value: string): value is TextOutputType {
  return (TEXT_OUTPUT_TYPES as readonly string[]).includes(value);
}

/**
 * Reads an assets.content row back.
 *
 * jsonb, so the shape is narrowed rather than asserted: a row written by an
 * older shape of the code should read as absent, not crash a page.
 */
export function readOutputContent(content: unknown): OutputContent | null {
  if (typeof content !== "object" || content === null || Array.isArray(content)) {
    return null;
  }

  const record = content as Record<string, unknown>;
  if (typeof record.body !== "string") return null;

  const parsed: OutputContent = { body: record.body };

  if (
    Array.isArray(record.variants) &&
    record.variants.every((entry) => typeof entry === "string")
  ) {
    parsed.variants = record.variants;
  }

  if (
    Array.isArray(record.beats) &&
    record.beats.every(
      (entry) =>
        typeof entry === "object" &&
        entry !== null &&
        typeof (entry as Record<string, unknown>).shot === "string" &&
        typeof (entry as Record<string, unknown>).say === "string",
    )
  ) {
    parsed.beats = record.beats as { shot: string; say: string }[];
  }

  if (typeof record.subject === "string") parsed.subject = record.subject;
  if (typeof record.headline === "string") parsed.headline = record.headline;
  if (typeof record.opening === "string") parsed.opening = record.opening;

  return parsed;
}

/**
 * The published length an output must fit. Only the listing description is
 * configurable per agent (section 7.2); the rest carry the ceiling their
 * format imposes. Shared by generation and the output screen, so the limit a
 * body was written to is the one the agent is warned against.
 */
export function characterLimitFor(type: TextOutputType, agentDefault: number): number {
  return type === "listing_description" ? agentDefault : OUTPUT_SPECS[type].characterLimit;
}
