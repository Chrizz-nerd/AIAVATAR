import { completionTokens } from "./completionTokens.js";
import dotenv from "dotenv";

dotenv.config();

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

export function hasValidOpenRouterKey(): boolean {
  const apiKey = process.env.OPENROUTER_API_KEY;
  return !!apiKey &&
    apiKey !== "YOUR_OPENROUTER_API_KEY" &&
    !apiKey.startsWith("YOUR_");
}

function getOpenRouterConfig() {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey || apiKey === "YOUR_OPENROUTER_API_KEY" || apiKey.startsWith("YOUR_")) {
    throw new Error("OPENROUTER_API_KEY is not set or invalid.");
  }
  const selected = process.env.OPENROUTER_MODEL?.trim();
  // The old Muse Ember free endpoint now returns 404, including for existing deployments.
  const model = !selected || selected === "openrouter/free" || selected === "meta/muse-ember-1.1:free"
    ? "nvidia/nemotron-3.5-lightning:free" : selected;
  return { apiKey, model };
}

function buildPayload(
  model: string,
  messages: any[],
  systemInstruction?: string,
  jsonMode: boolean = false,
  stream: boolean = false,
  disableReasoning: boolean = true
) {
  const payload: any = {
    model,
    messages: [] as any[],
    ...(stream ? { stream: true } : {}),
    ...(disableReasoning ? { reasoning: { enabled: false } } : {}),
  };

  if (systemInstruction) {
    payload.messages.push({
      role: "system",
      content: systemInstruction,
    });
  }

  payload.messages.push(...messages);

  if (jsonMode) {
    payload.response_format = { type: "json_object" };
  }

  return payload;
}

export type RequestOptions = { model?: string; signal?: AbortSignal };

export class ProviderFailure extends Error {
  constructor(readonly status: number, readonly retryAfter: number, readonly daily: boolean) {
    super(daily ? "Daily quota reached" : "Provider returned " + status);
  }
}

async function fetchOpenRouter(
  messages: any[],
  systemInstruction?: string,
  jsonMode: boolean = false,
  stream: boolean = false,
  options: RequestOptions = {}
): Promise<globalThis.Response> {
  const { apiKey, model: configured } = getOpenRouterConfig();
  const model = options.model || configured;

  const send = (disableReasoning: boolean) =>
    fetch(OPENROUTER_URL, {
      method: "POST",
      signal: options.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": "http://localhost:3000",
        "X-Title": "Interactive AI Avatar Teacher",
      },
      body: JSON.stringify(
        buildPayload(model, messages, systemInstruction, jsonMode, stream, disableReasoning)
      ),
    });

  let response = await send(true);
  if (!response.ok && response.status === 400) {
    const errPreview = await response.text();
    if (errPreview.toLowerCase().includes("reasoning")) {
      response = await send(false);
    } else {
      throw new ProviderFailure(400, 0, false);
    }
  }

  if (!response.ok) {
    const errText = await response.text();
    const daily = response.status === 429 && /per.day|daily|free.model[s]?.day|requests.day/i.test(errText);
    const delay = Number(response.headers.get("retry-after"));
    throw new ProviderFailure(response.status, Number.isFinite(delay) ? Math.max(0, Math.ceil(delay)) : 0, daily);
  }

  return response;
}

export function parseJsonResponse(content: string): any {
  let cleaned = content.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  }
  return JSON.parse(cleaned);
}

/**
 * Executes a chat completions request to OpenRouter API using native fetch.
 */
export async function generateOpenRouterCompletion(
  messages: any[],
  systemInstruction?: string,
  jsonMode: boolean = false,
  options: RequestOptions = {}
): Promise<any> {
  const response = await fetchOpenRouter(messages, systemInstruction, jsonMode, false, options);
  const data = await response.json();
  if (data.choices?.[0]?.finish_reason === "length") throw new Error("Incomplete lesson response");
  const content = data.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error("OpenRouter API returned an empty completion");
  }

  return jsonMode ? parseJsonResponse(content) : content;
}

/**
 * Executes a streaming chat completions request to OpenRouter API and yields text tokens.
 */
export async function* generateOpenRouterStream(
  messages: any[],
  systemInstruction?: string,
  jsonMode: boolean = false,
  options: RequestOptions = {}
): AsyncGenerator<string, void, unknown> {
  const response = await fetchOpenRouter(messages, systemInstruction, jsonMode, true, options);
  const reader = response.body?.getReader();

  if (!reader) {
    throw new Error("Could not acquire OpenRouter stream reader");
  }

  yield* completionTokens(reader);
}
