import { z } from "zod";
import {
  useGroups,
  type CustomerConstraints,
  type EvidenceField,
  type RecommendationClaim,
  type StructuredAssistantDraft,
} from "@/lib/domain";

export type ValidationResult<T> =
  | { success: true; data: T; errors?: never }
  | { success: false; errors: string[]; data?: never };

export const useGroupSchema = z.enum(useGroups);
export const genderFitSchema = z.enum(["men", "women", "unisex"]);
export const productStatusSchema = z.enum(["draft", "active", "archived"]);
export const stockStatusSchema = z.enum(["in_stock", "low_stock", "out_of_stock"]);
export const attributeLevelSchema = z.enum(["low", "medium", "high", "unknown"]);
export const ankleProfileSchema = z.enum(["low", "mid", "high", "unknown"]);
export const toeShapeSchema = z.enum(["round", "almond", "wide", "unknown"]);
export const claimTypeSchema = z.enum([
  "catalogue_fact",
  "visual_fact",
  "constraint_match",
  "subjective_opinion",
]);

export const EVIDENCE_FIELDS = [
  "name",
  "useGroup",
  "priceAmount",
  "currency",
  "genderFit",
  "availableSizes",
  "primaryColor",
  "upperMaterial",
  "outsoleMaterial",
  "closureType",
  "ankleProfile",
  "weightGrams",
  "cushioningLevel",
  "supportLevel",
  "flexibilityLevel",
  "gripLevel",
  "breathable",
  "waterResistant",
  "bestFor",
  "notRecommendedFor",
  "stockStatus",
  "approvedVisualAttributes",
] as const satisfies readonly EvidenceField[];

export const evidenceFieldSchema = z.enum(EVIDENCE_FIELDS);

export const CRITICAL_EVIDENCE_FIELDS: ReadonlySet<EvidenceField> = new Set([
  "name",
  "priceAmount",
  "currency",
  "availableSizes",
  "stockStatus",
  "useGroup",
  "genderFit",
  "waterResistant",
]);

export function isCriticalField(field: EvidenceField | null): boolean {
  return field !== null && CRITICAL_EVIDENCE_FIELDS.has(field);
}

export const customerConstraintsSchema = z.object({
  useGroups: z.array(useGroupSchema).default([]),
  excludedUseGroups: z.array(useGroupSchema).optional().default([]),
  budgetMax: z.number().finite().nonnegative().nullable().default(null),
  currency: z.literal("USD").default("USD"),
  sizes: z.array(z.number().finite().positive()).default([]),
  colors: z.array(z.string().trim().min(1)).default([]),
  genderFit: genderFitSchema.nullable().default(null),
  requiredFeatures: z.array(z.string().trim().min(1)).default([]),
  excludedFeatures: z.array(z.string().trim().min(1)).default([]),
  needsClarification: z.boolean().default(false),
  clarificationQuestion: z.string().trim().min(1).nullable().default(null),
  mentionedProductIds: z.array(z.string().trim().min(1)).optional().default([]),
  isComparison: z.boolean().optional().default(false),
  detectedLanguage: z.enum(["arabizi", "arabic", "english", "mixed"]).optional(),
  ageYears: z.number().int().min(0).max(120).nullable().optional().default(null),
  genderPreferenceProvided: z.boolean().optional().default(false),
  genderPreferenceConflicted: z.boolean().optional().default(false),
  budgetPreferenceProvided: z.boolean().optional().default(false),
  pendingQuestion: z.enum(["use_group", "eu_size", "gender", "budget"]).nullable().optional().default(null),
  clarificationAttempts: z.number().int().min(0).default(0),
  understanding: z.object({
    deterministicFields: z.array(z.string().trim().min(1)).default([]),
    semanticFields: z.array(z.string().trim().min(1)).default([]),
    semanticStatus: z.enum(["not_needed", "applied", "low_confidence", "unavailable", "invalid"]),
  }).strict().optional(),
}).transform((constraints) => ({
  ...constraints,
  genderPreferenceProvided: constraints.genderPreferenceProvided || constraints.genderFit !== null,
  budgetPreferenceProvided: constraints.budgetPreferenceProvided || constraints.budgetMax !== null,
}));

export const pendingConversationActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("set_budget"),
    budgetMax: z.number().finite().nonnegative(),
  }).strict(),
  z.object({ type: z.literal("clear_optional_preferences") }).strict(),
  z.object({ type: z.literal("start_new_search") }).strict(),
]);

export const recommendationClaimSchema = z
  .object({
    id: z.string().trim().min(1),
    productId: z.string().trim().min(1),
    type: claimTypeSchema,
    field: evidenceFieldSchema.nullable().default(null),
    value: z.unknown(),
    text: z.string().trim().min(1),
    critical: z.boolean().default(false),
  })
  .transform((claim) => ({
    ...claim,
    critical: claim.critical || isCriticalField(claim.field),
  }));

export const productRecommendationSchema = z.object({
  productId: z.string().trim().min(1),
  reason: z.string().trim().min(1),
  matchedConstraints: z.array(z.string().trim().min(1)).default([]),
  tradeoffs: z.array(z.string().trim().min(1)).default([]),
  claims: z.array(recommendationClaimSchema).default([]),
});

export const structuredAssistantDraftSchema = z
  .object({
    responseText: z.string().trim().min(1),
    recommendations: z.array(productRecommendationSchema).default([]),
    noMatch: z.boolean().default(false),
    clarificationQuestion: z.string().trim().min(1).nullable().default(null),
  })
  .superRefine((draft, context) => {
    if (!draft.noMatch && !draft.clarificationQuestion && draft.recommendations.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["recommendations"],
        message: "At least one recommendation is required unless this is a no-match or clarification.",
      });
    }
  });

function toValidationResult<T>(result: z.ZodSafeParseResult<T>): ValidationResult<T> {
  if (result.success) return { success: true, data: result.data };

  return {
    success: false,
    errors: result.error.issues.map((issue) => {
      const path = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
      return `${path}${issue.message}`;
    }),
  };
}

export function validateCustomerConstraints(input: unknown): ValidationResult<CustomerConstraints> {
  return toValidationResult(customerConstraintsSchema.safeParse(input));
}

export function validateRecommendationClaim(input: unknown): ValidationResult<RecommendationClaim> {
  return toValidationResult(recommendationClaimSchema.safeParse(input));
}

export function validateStructuredAssistantDraft(
  input: unknown,
): ValidationResult<StructuredAssistantDraft> {
  return toValidationResult(structuredAssistantDraftSchema.safeParse(input));
}
