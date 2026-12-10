/**
 * The single entry point for every Anthropic API call (section 8).
 *
 * Nothing else in the codebase may talk to the Anthropic API directly — no raw
 * `fetch`, no second client instance. Centralising it is what makes the timeout,
 * retry, error-mapping and prompt-cache rules enforceable rather than advisory.
 *
 * K9: this module reads ANTHROPIC_API_KEY and must only ever run on the server.
 */

// K9, enforced at build time: importing this module from a client component is
// a compile error, not a runtime surprise in someone's browser. Keep this as
// the first import — it is the guard, not a utility.
import "server-only";

import Anthropic from "@anthropic-ai/sdk";

// --- Models -----------------------------------------------------------------

/**
 * Model per job, from the table in section 3. Referenced by name everywhere
 * else so a model change is a one-line edit here, and so `standards_reviews`
 * and `assets` can record exactly which model produced a row.
 */
export const MODELS = {
  /** Listing copy and the repair pass. */
  generation: "claude-sonnet-5",
  /** Standards review. Quality critical — do not downgrade to save money. */
  review: "claude-sonnet-5",
  /** Claim extraction and simple classification. High volume, low complexity. */
  extraction: "claude-haiku-4-5-20251001",
} as const;

export type ModelId = (typeof MODELS)[keyof typeof MODELS];

// --- Client -----------------------------------------------------------------

/**
 * The SDK retries 408/409/429/5xx and connection errors with exponential
 * backoff on its own, which is what section 8 asks for. Raising the count from
 * the default of 2 costs nothing on the happy path.
 */
const MAX_RETRIES = 3;

/**
 * Timeout is in MILLISECONDS in the TypeScript SDK (it is seconds in the Python
 * one — easy to get wrong). Note the SDK retries timeouts too, so worst-case
 * wall clock is TIMEOUT_MS * (MAX_RETRIES + 1).
 */
const TIMEOUT_MS = 60_000;

/** Generous ceiling. Only tokens actually produced are billed. */
const DEFAULT_MAX_TOKENS = 16_000;

let client: Anthropic | null = null;

function getClient(): Anthropic {
  if (client) return client;

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new AiError("ANTHROPIC_API_KEY is not set", {
      userMessage:
        "Metin üretimi şu anda kullanılamıyor. Lütfen daha sonra tekrar deneyin.",
      retryable: false,
    });
  }

  client = new Anthropic({
    apiKey,
    timeout: TIMEOUT_MS,
    maxRetries: MAX_RETRIES,
  });
  return client;
}

// --- Errors -----------------------------------------------------------------

/**
 * Every failure leaves this module as an AiError carrying a message that is
 * safe and meaningful to show a user (section 8). Callers should surface
 * `userMessage` and log `message`.
 */
export class AiError extends Error {
  readonly userMessage: string;
  readonly retryable: boolean;

  constructor(
    message: string,
    options: { userMessage: string; retryable: boolean; cause?: unknown },
  ) {
    super(message, { cause: options.cause });
    this.name = "AiError";
    this.userMessage = options.userMessage;
    this.retryable = options.retryable;
  }
}

/** Most specific first — a single broad catch would lose retryable/not. */
/**
 * Two languages on purpose, and the split is the point: the first argument to
 * AiError is the log line and stays English like every other identifier and
 * comment (section 8), while userMessage is what an agent reads and is Turkish
 * (A16.11). Translating the log lines would make the server logs harder to
 * search without helping anyone.
 */
/**
 * Anthropic bills through the same 400 it uses for a malformed request, so the
 * status code cannot tell the two apart — only the message can. Keeping them
 * together was wrong in the way that matters: an agent whose account is out of
 * credit was told "something went wrong, please try again", which is advice
 * that cannot work and hides the one fact that would fix it. The first live run
 * after the Turkish release failed all eight outputs on exactly this.
 *
 * Exported for the test, which pins the sentence Anthropic actually returns.
 */
export function isBillingFailure(message: string): boolean {
  return /credit balance is too low|billing|purchase credits/i.test(message);
}

export function toAiError(error: unknown): AiError {
  if (error instanceof AiError) return error;

  if (error instanceof Anthropic.AuthenticationError) {
    return new AiError("Anthropic rejected the API key", {
      userMessage:
        "Metin üretimi şu anda kullanılamıyor. Lütfen daha sonra tekrar deneyin.",
      retryable: false,
      cause: error,
    });
  }

  if (error instanceof Anthropic.RateLimitError) {
    // The SDK already exhausted its retries by the time this surfaces.
    return new AiError("Anthropic rate limit exceeded", {
      userMessage:
        "Şu anda çok sayıda ilan üretiliyor. Lütfen bir dakika sonra tekrar deneyin.",
      retryable: true,
      cause: error,
    });
  }

  if (error instanceof Anthropic.BadRequestError && isBillingFailure(error.message)) {
    return new AiError(`Anthropic account is out of credit: ${error.message}`, {
      userMessage:
        "Metin üretimi şu anda kullanılamıyor. Hesapta bakiye kalmadığı için " +
        "yeni metin yazılamıyor; tekrar denemek sonucu değiştirmez.",
      retryable: false,
      cause: error,
    });
  }

  if (error instanceof Anthropic.BadRequestError) {
    return new AiError(`Malformed request to Anthropic: ${error.message}`, {
      userMessage:
        "Bu çıktı hazırlanırken bir şeyler ters gitti. Lütfen tekrar deneyin.",
      retryable: false,
      cause: error,
    });
  }

  if (error instanceof Anthropic.APIConnectionTimeoutError) {
    return new AiError("Anthropic request timed out", {
      userMessage: "Bu işlem çok uzun sürdü. Lütfen tekrar deneyin.",
      retryable: true,
      cause: error,
    });
  }

  if (error instanceof Anthropic.APIConnectionError) {
    return new AiError("Could not reach Anthropic", {
      userMessage: "Metin servisine ulaşılamadı. Lütfen tekrar deneyin.",
      retryable: true,
      cause: error,
    });
  }

  if (error instanceof Anthropic.APIError) {
    const status = error.status ?? 0;
    return new AiError(`Anthropic API error ${status}: ${error.message}`, {
      userMessage: "Bu çıktı üretilirken bir şeyler ters gitti.",
      retryable: status >= 500,
      cause: error,
    });
  }

  return new AiError(
    error instanceof Error ? error.message : "Unknown failure calling Anthropic",
    {
      userMessage: "Bu çıktı üretilirken bir şeyler ters gitti.",
      retryable: false,
      cause: error,
    },
  );
}

// --- Prompt cache discipline ------------------------------------------------

/**
 * Section 3 requires the cached prefix to be one large block whose bytes never
 * change. Caching is a prefix match, so a single interpolated date or listing
 * field silently drops the hit rate to zero and nothing visibly breaks.
 *
 * These two guards make that failure loud instead of silent. They only warn —
 * a cache miss is a cost problem, never a reason to fail a user's request.
 */
const seenPrefixes = new Map<string, string>();

function fingerprint(text: string): string {
  // Not cryptographic — this only needs to notice that bytes changed.
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (Math.imul(31, hash) + text.charCodeAt(i)) | 0;
  }
  return `${hash}:${text.length}`;
}

/**
 * Rough chars-per-token. Only used to flag a prefix too short to ever cache.
 *
 * Four is the English figure, and the prompts are Turkish, which tokenises
 * into more tokens per character — so this underestimates, and the warning
 * errs towards firing when the prefix would in fact have cached. That is the
 * safe direction: a false warning costs a look, a missed one costs the bill
 * every call with no other symptom. The real number comes from a live call's
 * usage, not from here.
 */
const CHARS_PER_TOKEN = 4;

/**
 * The cache floor is not the same for every model: the small models need a
 * longer prefix before anything is stored. A prompt sized for Sonnet and then
 * pointed at Haiku caches nothing at all, and the only symptom is the bill.
 */
const MIN_CACHEABLE_TOKENS: Readonly<Record<string, number>> = {
  // 4096, not 2048. The 2048 figure this file first carried was wrong, and
  // claim extraction — the highest-volume call in the pipeline — sat at ~3,900
  // tokens and was never cached. Measured in the pre-launch audit: two
  // identical calls, 0 tokens written or read from cache.
  "claude-haiku-4-5-20251001": 4096,
};

const DEFAULT_MIN_CACHEABLE_TOKENS = 1024;

// --- Request shape per model ------------------------------------------------

/**
 * Haiku 4.5 predates `output_config.effort` and adaptive thinking; the API
 * rejects either with a 400. This was invisible until the first live run,
 * where every claim extraction failed on "This model does not support the
 * effort parameter" — and so every output failed K2 verification.
 */
const NO_EFFORT_OR_ADAPTIVE: ReadonlySet<string> = new Set([
  "claude-haiku-4-5-20251001",
]);

type Effort = "low" | "medium" | "high" | "xhigh" | "max";

/**
 * The model-dependent part of a request. Pure, so the rule above is tested
 * without a network call.
 */
export function requestShape(
  model: ModelId,
  effort: Effort,
  thinking: boolean,
): {
  output_config?: { effort: Effort };
  thinking?: { type: "adaptive" };
} {
  if (NO_EFFORT_OR_ADAPTIVE.has(model)) {
    // Dropping effort is safe: it only tunes depth. Dropping thinking is not —
    // a caller that asked for it would silently get a shallower answer.
    if (thinking) {
      throw new AiError(`${model} does not support adaptive thinking`, {
        userMessage: "Bu çıktı hazırlanırken bir şeyler ters gitti.",
        retryable: false,
      });
    }
    return {};
  }

  return {
    output_config: { effort },
    ...(thinking ? { thinking: { type: "adaptive" as const } } : {}),
  };
}

function checkPrefixStability(
  promptId: string,
  prefix: string,
  model: ModelId,
): void {
  const estimatedTokens = prefix.length / CHARS_PER_TOKEN;
  const minimum = MIN_CACHEABLE_TOKENS[model] ?? DEFAULT_MIN_CACHEABLE_TOKENS;

  if (estimatedTokens < minimum) {
    console.warn(
      `[ai] Cached prefix "${promptId}" is ~${Math.round(estimatedTokens)} tokens, ` +
        `below the ~${minimum} minimum for ${model}. It will not be cached.`,
    );
  }

  const current = fingerprint(prefix);
  const previous = seenPrefixes.get(promptId);
  if (previous === undefined) {
    seenPrefixes.set(promptId, current);
    return;
  }
  if (previous !== current) {
    console.warn(
      `[ai] Cached prefix "${promptId}" changed between calls. Every cache hit ` +
        `is lost. Something variable (a date, listing data, a user name) has ` +
        `leaked above the cache breakpoint — see section 3.`,
    );
    seenPrefixes.set(promptId, current);
  }
}

// --- Completion -------------------------------------------------------------

export type CompleteOptions = {
  model: ModelId;
  /**
   * Stable identifier for the cached prefix ("standard", "claim-extraction").
   * Used to detect a prefix that changed between calls.
   */
  promptId: string;
  /**
   * The frozen prefix: writing standard, style guide, output instructions.
   * Cached. Must contain NOTHING that varies per request — no listing data,
   * no country code, no timestamp (section 3).
   */
  cachedPrefix: string;
  /** Everything variable. Sits below the cache breakpoint. */
  input: string;
  maxTokens?: number;
  /**
   * Thinking depth and overall token spend. Defaults to "high". Ignored on
   * models that do not take it (see requestShape).
   */
  effort?: Effort;
  /**
   * Adaptive thinking. On by default; turn off only for trivial extraction.
   * Must be false for a model without adaptive thinking.
   */
  thinking?: boolean;
};

export type CompleteResult = {
  text: string;
  modelId: ModelId;
  usage: {
    inputTokens: number;
    outputTokens: number;
    cacheReadTokens: number;
    cacheCreationTokens: number;
  };
};

/**
 * One text completion, with the section 3 cache layout enforced by shape:
 * the cached prefix is a separate argument from the variable input, so it is
 * awkward to accidentally interpolate listing data into the cached half.
 *
 * Deliberately omits `temperature` / `top_p` / `top_k` — Sonnet 5 rejects them
 * with a 400.
 */
export async function complete(
  options: CompleteOptions,
): Promise<CompleteResult> {
  const {
    model,
    promptId,
    cachedPrefix,
    input,
    maxTokens = DEFAULT_MAX_TOKENS,
    effort = "high",
    thinking = true,
  } = options;

  checkPrefixStability(promptId, cachedPrefix, model);

  try {
    const response = await getClient().messages.create({
      model,
      max_tokens: maxTokens,
      ...requestShape(model, effort, thinking),
      system: [
        {
          type: "text",
          text: cachedPrefix,
          // The breakpoint. Everything above is cached, everything below is not.
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: [{ role: "user", content: input }],
    });

    if (response.stop_reason === "refusal") {
      throw new AiError("Anthropic declined the request", {
        userMessage:
          "Bu çıktı üretilemedi. İlan bilgilerini gözden geçirip tekrar deneyin.",
        retryable: false,
      });
    }

    const text = response.content
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("")
      .trim();

    if (text.length === 0) {
      throw new AiError(`Empty completion (stop_reason=${response.stop_reason})`, {
        userMessage: "Bu çıktı üretilirken bir şeyler ters gitti.",
        retryable: true,
      });
    }

    return {
      text,
      modelId: model,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        cacheReadTokens: response.usage.cache_read_input_tokens ?? 0,
        cacheCreationTokens: response.usage.cache_creation_input_tokens ?? 0,
      },
    };
  } catch (error) {
    throw toAiError(error);
  }
}
