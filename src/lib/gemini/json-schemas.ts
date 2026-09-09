/**
 * Native JSON Schemas for Gemini structured output (`responseJsonSchema`).
 *
 * These mirror the Zod schemas used for local validation but stay within the
 * subset supported by the Gemini API (type/properties/required/enum/items,
 * no custom refinements). Zod/local validation remains the authoritative
 * second layer: native schemas reduce malformed output, they never replace
 * `validateStructuredAssistantDraft` or the semantic-intent schema check.
 */

export const ASSISTANT_DRAFT_JSON_SCHEMA = {
  type: "object",
  properties: {
    responseText: { type: "string", description: "Lebanese Arabizi reply to the customer" },
    recommendations: {
      type: "array",
      items: {
        type: "object",
        properties: {
          productId: { type: "string" },
          reason: { type: "string" },
          matchedConstraints: { type: "array", items: { type: "string" } },
          tradeoffs: { type: "array", items: { type: "string" } },
          claims: {
            type: "array",
            items: {
              type: "object",
              properties: {
                id: { type: "string" },
                productId: { type: "string" },
                type: {
                  type: "string",
                  enum: [
                    "catalogue_fact",
                    "visual_fact",
                    "constraint_match",
                    "subjective_opinion",
                  ],
                },
                field: { type: "string" },
                value: {},
                text: { type: "string" },
                critical: { type: "boolean" },
              },
              required: ["id", "productId", "type", "text"],
              additionalProperties: true,
            },
          },
        },
        required: ["productId", "reason"],
        additionalProperties: true,
      },
    },
    noMatch: { type: "boolean" },
    clarificationQuestion: { type: "string" },
  },
  required: ["responseText", "recommendations", "noMatch"],
  additionalProperties: true,
} as const;

export const SEMANTIC_INTENT_JSON_SCHEMA = {
  type: "object",
  properties: {
    intent: {
      type: "string",
      enum: ["catalogue", "unsupported_footwear", "off_topic", "ambiguous"],
    },
    intentEvidence: { type: "string" },
    requestMode: { type: "string", enum: ["new_search", "product_follow_up"] },
    requestModeEvidence: { type: "string" },
    requestModeConfidence: { type: "string", enum: ["high", "medium", "low"] },
    requestModeAmbiguous: { type: "boolean" },
    useGroup: {
      type: "string",
      enum: [
        "road_running",
        "walking",
        "training_gym",
        "lifestyle_casual",
        "trail_outdoor",
        "court_basketball",
        "skate_retro",
      ],
    },
    useEvidence: { type: "string" },
    useConfidence: { type: "string", enum: ["high", "medium", "low"] },
    useAmbiguous: { type: "boolean" },
    size: { type: "number" },
    sizeEvidence: { type: "string" },
    sizeConfidence: { type: "string", enum: ["high", "medium", "low"] },
    sizeAmbiguous: { type: "boolean" },
    collectionPreference: {
      type: "string",
      enum: ["men", "women", "no_preference"],
    },
    collectionEvidence: { type: "string" },
    collectionConfidence: { type: "string", enum: ["high", "medium", "low"] },
    collectionAmbiguous: { type: "boolean" },
    budgetPreference: { type: "string", enum: ["no_fixed_budget"] },
    budgetEvidence: { type: "string" },
    budgetConfidence: { type: "string", enum: ["high", "medium", "low"] },
    budgetAmbiguous: { type: "boolean" },
    budgetMax: { type: "number" },
    budgetAmountEvidence: { type: "string" },
    budgetAmountConfidence: { type: "string", enum: ["high", "medium", "low"] },
    budgetAmountAmbiguous: { type: "boolean" },
    confidence: { type: "string", enum: ["high", "medium", "low"] },
    ambiguous: { type: "boolean" },
  },
  required: ["intent", "confidence", "ambiguous"],
  additionalProperties: false,
} as const;
