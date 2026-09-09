import { ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { useGroupSchema } from "@/lib/validation/schemas";
import {
  classifyGeminiFailure,
  getGeminiCircuitFailure,
  getGeminiClient,
  isGeminiConfigured,
  isRetryableGeminiFailure,
  noteGeminiFailure,
  type GeminiFailureCode,
} from "@/lib/gemini/client";
import {
  buildSemanticIntentPrompt,
  SEMANTIC_INTENT_SYSTEM_PROMPT,
} from "@/lib/gemini/prompts";
import { SEMANTIC_INTENT_JSON_SCHEMA } from "@/lib/gemini/json-schemas";
import type { RuntimeAssistantSettings } from "@/lib/persistence/assistant-settings-repository";
import { parseGeminiJson, withTimeout } from "@/lib/gemini/structured-output";

const SEMANTIC_INTENT_TIMEOUT_MS = 10_000;
const confidenceSchema = z.enum(["high", "medium", "low"]);
const evidenceSchema = z.string().trim().min(1).max(160).nullable();
const sizeValueSchema = z.number().int().min(30).max(55).nullable().default(null);
const budgetAmountSchema = z.number().finite().min(0).max(100_000).nullable().default(null);

export const semanticIntentSchema = z.object({
  intent: z.enum(["catalogue", "unsupported_footwear", "off_topic", "ambiguous"]),
  intentEvidence: evidenceSchema,
  requestMode: z.enum(["new_search", "product_follow_up"]).nullable().default(null),
  requestModeEvidence: evidenceSchema.default(null),
  requestModeConfidence: confidenceSchema.default("low"),
  requestModeAmbiguous: z.boolean().default(false),
  useGroup: useGroupSchema.nullable(),
  useEvidence: evidenceSchema,
  useConfidence: confidenceSchema,
  useAmbiguous: z.boolean(),
  size: sizeValueSchema,
  sizeEvidence: evidenceSchema.default(null),
  sizeConfidence: confidenceSchema.default("low"),
  sizeAmbiguous: z.boolean().default(false),
  collectionPreference: z.enum(["men", "women", "no_preference"]).nullable(),
  collectionEvidence: evidenceSchema.refine(
    (value) => value === null || !/\bunisex\b|للجنسين/i.test(value),
    "Unisex is not an accepted customer preference.",
  ),
  collectionConfidence: confidenceSchema,
  collectionAmbiguous: z.boolean(),
  budgetPreference: z.literal("no_fixed_budget").nullable(),
  budgetEvidence: evidenceSchema,
  budgetConfidence: confidenceSchema,
  budgetAmbiguous: z.boolean(),
  budgetMax: budgetAmountSchema,
  budgetAmountEvidence: evidenceSchema.default(null),
  budgetAmountConfidence: confidenceSchema.default("low"),
  budgetAmountAmbiguous: z.boolean().default(false),
  confidence: confidenceSchema,
  ambiguous: z.boolean(),
}).strict().superRefine((value, context) => {
  if (value.intent !== "catalogue" && value.useGroup !== null) {
    context.addIssue({ code: "custom", path: ["useGroup"], message: "Non-catalogue intent cannot include a use group." });
  }
  if (value.intent !== "catalogue" && (value.collectionPreference !== null || value.budgetPreference !== null)) {
    context.addIssue({ code: "custom", path: ["intent"], message: "Non-catalogue intent cannot include profile slots." });
  }
  if (value.intent !== "catalogue" && value.requestMode !== null) {
    context.addIssue({ code: "custom", path: ["requestMode"], message: "Non-catalogue intent cannot include a shopping request mode." });
  }
  if (value.intent === "ambiguous" && !value.ambiguous) {
    context.addIssue({ code: "custom", path: ["ambiguous"], message: "Ambiguous intent must set ambiguous to true." });
  }
  if (value.budgetPreference !== null && value.budgetMax !== null) {
    context.addIssue({ code: "custom", path: ["budgetMax"], message: "A request cannot be both no-fixed-budget and a fixed maximum." });
  }
  if (value.intent !== "catalogue" && value.intentEvidence === null) {
    context.addIssue({ code: "custom", path: ["intentEvidence"], message: "Special intent requires evidence." });
  }
  const slots = [
    ["requestMode", value.requestMode, "requestModeEvidence", value.requestModeEvidence, value.requestModeAmbiguous],
    ["useGroup", value.useGroup, "useEvidence", value.useEvidence, value.useAmbiguous],
    ["size", value.size, "sizeEvidence", value.sizeEvidence, value.sizeAmbiguous],
    ["collectionPreference", value.collectionPreference, "collectionEvidence", value.collectionEvidence, value.collectionAmbiguous],
    ["budgetPreference", value.budgetPreference, "budgetEvidence", value.budgetEvidence, value.budgetAmbiguous],
    ["budgetMax", value.budgetMax, "budgetAmountEvidence", value.budgetAmountEvidence, value.budgetAmountAmbiguous],
  ] as const;
  for (const [valuePath, slotValue, evidencePath, evidence, slotAmbiguous] of slots) {
    if ((slotValue === null) !== (evidence === null)) {
      context.addIssue({ code: "custom", path: [evidencePath], message: `${valuePath} and its evidence must both be null or non-null.` });
    }
    if (slotAmbiguous && slotValue !== null) {
      context.addIssue({ code: "custom", path: [valuePath], message: `Ambiguous ${valuePath} must be null.` });
    }
  }
});

export type SemanticIntent = z.infer<typeof semanticIntentSchema>;

export interface SemanticIntentResult {
  data: SemanticIntent | null;
  status: "not_needed" | "applied" | "low_confidence" | "unavailable" | "invalid";
  tokenCount: number;
  errorCode: GeminiFailureCode | null;
}

function normalizeEvidence(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim();
}

export function semanticEvidenceMatches(source: string, evidence: string): boolean {
  const normalizedSource = normalizeEvidence(source);
  const normalizedEvidence = normalizeEvidence(evidence);
  return normalizedEvidence.length > 0 && normalizedSource.includes(normalizedEvidence);
}

export async function interpretSemanticIntent(
  userMessage: string,
  settings: RuntimeAssistantSettings,
  recentMessages: Array<{ role: "user" | "assistant"; content: string }> = [],
): Promise<SemanticIntentResult> {
  if (!isGeminiConfigured()) {
    return { data: null, status: "unavailable", tokenCount: 0, errorCode: null };
  }
  const circuitFailure = getGeminiCircuitFailure();
  if (circuitFailure) {
    return { data: null, status: "unavailable", tokenCount: 0, errorCode: circuitFailure };
  }
  const ai = getGeminiClient();
  if (!ai) return { data: null, status: "unavailable", tokenCount: 0, errorCode: null };

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: settings.modelName,
          contents: buildSemanticIntentPrompt(userMessage, recentMessages),
          config: {
            systemInstruction: SEMANTIC_INTENT_SYSTEM_PROMPT,
            responseMimeType: "application/json",
            responseJsonSchema: SEMANTIC_INTENT_JSON_SCHEMA,
            temperature: 0,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
            maxOutputTokens: 768,
            abortSignal: AbortSignal.timeout(SEMANTIC_INTENT_TIMEOUT_MS),
          },
        }),
        SEMANTIC_INTENT_TIMEOUT_MS,
        `Gemini semantic intent request timed out after ${SEMANTIC_INTENT_TIMEOUT_MS}ms`,
      );
      const parsed = semanticIntentSchema.safeParse(parseGeminiJson(response.text?.trim() || ""));
      if (!parsed.success) {
        return {
          data: null,
          status: "invalid",
          tokenCount: response.usageMetadata?.totalTokenCount || 0,
          errorCode: "MODEL_INVALID_OUTPUT",
        };
      }
      const evidenceValues = [
        parsed.data.intentEvidence,
        parsed.data.requestModeEvidence,
        parsed.data.useEvidence,
        parsed.data.sizeEvidence,
        parsed.data.collectionEvidence,
        parsed.data.budgetEvidence,
        parsed.data.budgetAmountEvidence,
      ].filter((value): value is string => value !== null);
      const customerEvidenceSources = [
        userMessage,
        ...recentMessages.filter((message) => message.role === "user").map((message) => message.content),
      ];
      if (evidenceValues.some((evidence) => !customerEvidenceSources.some((source) => semanticEvidenceMatches(source, evidence)))) {
        return {
          data: null,
          status: "invalid",
          tokenCount: response.usageMetadata?.totalTokenCount || 0,
          errorCode: "MODEL_INVALID_OUTPUT",
        };
      }
      const highConfidence =
        (parsed.data.intent !== "catalogue" && parsed.data.confidence === "high" && !parsed.data.ambiguous) ||
        (parsed.data.requestMode !== null && parsed.data.requestModeConfidence === "high" && !parsed.data.requestModeAmbiguous) ||
        (parsed.data.useGroup !== null && parsed.data.useConfidence === "high" && !parsed.data.useAmbiguous) ||
        (parsed.data.size !== null && parsed.data.sizeConfidence === "high" && !parsed.data.sizeAmbiguous) ||
        (parsed.data.collectionPreference !== null && parsed.data.collectionConfidence === "high" && !parsed.data.collectionAmbiguous) ||
        (parsed.data.budgetPreference !== null && parsed.data.budgetConfidence === "high" && !parsed.data.budgetAmbiguous) ||
        (parsed.data.budgetMax !== null && parsed.data.budgetAmountConfidence === "high" && !parsed.data.budgetAmountAmbiguous);
      return {
        data: parsed.data,
        status: highConfidence ? "applied" : "low_confidence",
        tokenCount: response.usageMetadata?.totalTokenCount || 0,
        errorCode: null,
      };
    } catch (error) {
      lastError = error;
      if (attempt === 0 && isRetryableGeminiFailure(error)) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        continue;
      }
      break;
    }
  }

  const errorCode = classifyGeminiFailure(lastError);
  noteGeminiFailure(errorCode);
  return {
    data: null,
    status: errorCode === "MODEL_INVALID_OUTPUT" ? "invalid" : "unavailable",
    tokenCount: 0,
    errorCode,
  };
}
