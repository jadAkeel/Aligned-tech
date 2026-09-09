import type { GenderFit, Product, UseGroup } from "./product";
import type { SafetyVerdict } from "./evaluation";

export interface CustomerConstraints {
  useGroups: UseGroup[];
  excludedUseGroups?: UseGroup[];
  budgetMax: number | null;
  currency: "USD";
  sizes: number[];
  colors: string[];
  genderFit: GenderFit | null;
  requiredFeatures: string[];
  excludedFeatures: string[];
  needsClarification: boolean;
  clarificationQuestion: string | null;
  mentionedProductIds?: string[];
  isComparison?: boolean;
  detectedLanguage?: "arabizi" | "arabic" | "english" | "mixed";
  ageYears?: number | null;
  genderPreferenceProvided?: boolean;
  genderPreferenceConflicted?: boolean;
  budgetPreferenceProvided?: boolean;
  pendingQuestion?: "use_group" | "eu_size" | "gender" | "budget" | null;
  /** Consecutive turns asking the same pending slot (loop-escalation state). */
  clarificationAttempts?: number;
  understanding?: {
    deterministicFields: string[];
    semanticFields: string[];
    semanticStatus: "not_needed" | "applied" | "low_confidence" | "unavailable" | "invalid";
  };
}

export type PendingConversationAction =
  | { type: "set_budget"; budgetMax: number }
  | { type: "clear_optional_preferences" }
  | { type: "start_new_search" };

export type EvidenceField =
  | keyof Pick<
      Product,
      | "name"
      | "useGroup"
      | "priceAmount"
      | "currency"
      | "genderFit"
      | "availableSizes"
      | "primaryColor"
      | "upperMaterial"
      | "outsoleMaterial"
      | "closureType"
      | "ankleProfile"
      | "weightGrams"
      | "cushioningLevel"
      | "supportLevel"
      | "flexibilityLevel"
      | "gripLevel"
      | "breathable"
      | "waterResistant"
      | "bestFor"
      | "notRecommendedFor"
      | "stockStatus"
    >
  | "approvedVisualAttributes";

export type ClaimType =
  | "catalogue_fact"
  | "visual_fact"
  | "constraint_match"
  | "subjective_opinion";

export interface RecommendationClaim {
  id: string;
  productId: string;
  type: ClaimType;
  field: EvidenceField | null;
  value: unknown;
  text: string;
  critical: boolean;
}

export interface ProductRecommendation {
  productId: string;
  reason: string;
  matchedConstraints: string[];
  tradeoffs: string[];
  claims: RecommendationClaim[];
}

export interface StructuredAssistantDraft {
  responseText: string;
  recommendations: ProductRecommendation[];
  noMatch: boolean;
  clarificationQuestion: string | null;
  safetyVerdict?: SafetyVerdict;
}
