import { GoogleGenAI } from "@google/genai";

let geminiInstance: GoogleGenAI | null = null;
let providerUnavailableUntil = 0;
let providerUnavailableCode: GeminiFailureCode | null = null;

export type GeminiFailureCode =
  | "MODEL_QUOTA_EXHAUSTED"
  | "MODEL_CONFIGURATION_ERROR"
  | "MODEL_TIMEOUT"
  | "MODEL_INVALID_OUTPUT"
  | "MODEL_TEMPORARY_ERROR";

function errorText(error: unknown): string {
  if (error instanceof Error) return `${error.name} ${error.message}`.toLowerCase();
  if (typeof error === "string") return error.toLowerCase();
  try {
    return JSON.stringify(error).toLowerCase();
  } catch {
    return "unknown gemini error";
  }
}

export function classifyGeminiFailure(error: unknown): GeminiFailureCode {
  const text = errorText(error);
  if (/resource_exhausted|quota|rate.?limit|\b429\b/.test(text)) {
    return "MODEL_QUOTA_EXHAUSTED";
  }
  if (/api.?key|unauth|permission|forbidden|\b401\b|\b403\b|model.*not found|\b404\b/.test(text)) {
    return "MODEL_CONFIGURATION_ERROR";
  }
  if (/timeout|timed out|aborterror|aborted/.test(text)) {
    return "MODEL_TIMEOUT";
  }
  if (/invalid json|schema validation|did not contain a valid json|invalid output/.test(text)) {
    return "MODEL_INVALID_OUTPUT";
  }
  return "MODEL_TEMPORARY_ERROR";
}

export function isRetryableGeminiFailure(error: unknown): boolean {
  const code = classifyGeminiFailure(error);
  return code === "MODEL_TIMEOUT" || code === "MODEL_TEMPORARY_ERROR";
}

export function noteGeminiFailure(code: GeminiFailureCode): void {
  if (code !== "MODEL_QUOTA_EXHAUSTED" && code !== "MODEL_CONFIGURATION_ERROR") return;
  providerUnavailableCode = code;
  providerUnavailableUntil = Date.now() + 5 * 60_000;
}

export function getGeminiCircuitFailure(): GeminiFailureCode | null {
  if (Date.now() >= providerUnavailableUntil) {
    providerUnavailableUntil = 0;
    providerUnavailableCode = null;
  }
  return providerUnavailableCode;
}

export function clearGeminiCircuit(): void {
  providerUnavailableUntil = 0;
  providerUnavailableCode = null;
}

export function getGeminiApiKey(): string | null {
  return process.env.GEMINI_API_KEY?.trim() || null;
}

export function isGeminiConfigured(): boolean {
  const key = getGeminiApiKey();
  return Boolean(key && key.length > 5);
}

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash";
}

export function getGeminiClient(): GoogleGenAI | null {
  if (typeof window !== "undefined") {
    throw new Error("Gemini client must only be initialized on the server");
  }

  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return null;
  }

  if (!geminiInstance) {
    geminiInstance = new GoogleGenAI({ apiKey });
  }

  return geminiInstance;
}
