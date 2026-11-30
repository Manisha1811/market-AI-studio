import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

export const AI_MODEL = "claude-opus-5-5";

/** True when an API key is configured on the server. Without it, requests wait visibly. */
export const isAiConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY);

/** An error with a message that is safe and helpful to show the business owner. */
export class EngineError extends Error {
  constructor(public friendly: string, public retryable: boolean, public detail?: string) {
    super(friendly);
  }
}

let client: Anthropic | null = null;
function getClient() {
  if (!isAiConfigured()) throw new EngineError("MarketAI's AI service isn't connected yet.", false, "ANTHROPIC_API_KEY missing");
  client ??= new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
    authToken: null,
    // Explicit, so a stray ANTHROPIC_BASE_URL in the hosting environment is never picked up.
    baseURL: process.env.MARKETAI_ANTHROPIC_BASE_URL || "https://api.anthropic.com",
    maxRetries: 2,      // SDK retries 408/409/429/5xx and connection errors with backoff
    timeout: 180_000,
  });
  return client;
}

export type AiResult<T> = { data: T; model: string; inputTokens: number; outputTokens: number };

/**
 * One structured call: Claude must return JSON matching `schema`.
 * Uses server-side refusal fallbacks so a rare safety decline is retried on another model.
 */
export async function generate<S extends z.ZodType>(opts: {
  schema: S;
  system: string;
  prompt: string;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
}): Promise<AiResult<z.infer<S>>> {
  const anthropic = getClient();
  let res;
  try {
    res = await anthropic.beta.messages.parse({
      model: AI_MODEL,
      max_tokens: opts.maxTokens ?? 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: opts.system,
      messages: [{ role: "user", content: opts.prompt }],
      output_config: { effort: opts.effort ?? "medium", format: betaZodOutputFormat(opts.schema) },
    });
  } catch (e) {
    throw toEngineError(e);
  }

  if (res.stop_reason === "refusal") {
    throw new EngineError(
      "The AI declined to write this part. Try rewording your request, or retry.",
      false,
      `refusal: ${res.stop_details?.category ?? "unknown"}`,
    );
  }
  if (res.stop_reason === "max_tokens") {
    throw new EngineError("The AI's answer was cut off because it was too long. Retrying usually fixes this.", true, "max_tokens");
  }
  if (!res.parsed_output) {
    throw new EngineError("The AI returned an incomplete answer. Retrying usually fixes this.", true, "parse_failed");
  }
  return {
    data: res.parsed_output as z.infer<S>,
    model: res.model,
    inputTokens: res.usage.input_tokens + (res.usage.cache_read_input_tokens ?? 0) + (res.usage.cache_creation_input_tokens ?? 0),
    outputTokens: res.usage.output_tokens,
  };
}

function toEngineError(e: unknown): EngineError {
  if (e instanceof EngineError) return e;
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
    return new EngineError("MarketAI couldn't sign in to the AI service. An administrator needs to check the API key.", false, `auth ${e.status}`);
  }
  if (e instanceof Anthropic.RateLimitError) {
    return new EngineError("The AI service is busy right now. Please retry in a minute.", true, "429");
  }
  if (e instanceof Anthropic.BadRequestError) {
    return new EngineError("The AI service couldn't process this step. Please retry; if it keeps failing, try rewording your request.", false, `400 ${e.message}`);
  }
  if (e instanceof Anthropic.APIConnectionTimeoutError) {
    return new EngineError("The AI service took too long to answer. Please retry.", true, "timeout");
  }
  if (e instanceof Anthropic.APIConnectionError) {
    return new EngineError("MarketAI couldn't reach the AI service. Check back in a moment and retry.", true, "connection");
  }
  if (e instanceof Anthropic.APIError) {
    return new EngineError("The AI service had a temporary problem. Please retry.", true, `api ${e.status}`);
  }
  return new EngineError("Something unexpected went wrong in this step. Please retry.", true, e instanceof Error ? e.message : String(e));
}
