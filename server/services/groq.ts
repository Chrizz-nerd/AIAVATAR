import { completionTokens } from "./completionTokens";
import dotenv from "dotenv";

dotenv.config();

const groqApiKey = process.env.GROQ_API_KEY;

export function hasValidGroqKey(): boolean {
  return !!groqApiKey && 
         groqApiKey !== "YOUR_GROQ_API_KEY" && 
         !groqApiKey.startsWith("YOUR_");
}

/**
 * Executes a chat completions request to Groq API using native fetch.
 */
export async function generateGroqCompletion(
  messages: any[],
  systemInstruction?: string,
  jsonMode: boolean = false
): Promise<any> {
  if (!hasValidGroqKey()) {
    throw new Error("GROQ_API_KEY is not set or invalid.");
  }

  const payload: any = {
    model: "llama-3.3-70b-versatile",
    messages: [],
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

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${groqApiKey}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Groq API error (status ${response.status}): ${errText}`);
  }

  const data = await response.json();
  if (data.choices?.[0]?.finish_reason === "length") throw new Error("Incomplete lesson response");
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("Groq API returned an empty completion");
  }

  return jsonMode ? JSON.parse(content.trim()) : content;
}

/**
 * Executes a streaming chat completions request to Groq API using native fetch and yields text tokens.
 */
export async function* generateGroqStream(
  messages: any[],
  systemInstruction?: string,
  jsonMode: boolean = false
): AsyncGenerator<string, void, unknown> {
  if (!hasValidGroqKey()) {
    throw new Error("GROQ_API_KEY is not set or invalid.");
  }

  const payload: any = {
    model: "llama-3.3-70b-versatile",
    messages: [] as any[],
    stream: true,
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

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${groqApiKey}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Groq stream API error (status ${response.status}): ${errText}`);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("Could not acquire Groq stream reader");
  }

  yield* completionTokens(reader);
}
