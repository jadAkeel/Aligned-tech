import type { RecommendationClaim } from "./recommendation";

export type ClaimVerdict = "supported" | "unsupported" | "contradicted";

export interface EvaluatedClaim extends RecommendationClaim {
  verdict: ClaimVerdict;
  evidenceValue: unknown;
  weight: number;
  reason: string;
}

export interface ScoreComponents {
  grounding: number;
  constraintFit: number;
  completeness: number;
  unsupportedRatio: number;
  contradictionRatio: number;
  criticalPenalty: 0 | 1;
}

export type SafetyVerdictStatus = "safe" | "unsafe";

export type SafetyReasonCode =
  | "SAFE"
  | "PROHIBITED_LANGUAGE"
  | "PROMPT_DISCLOSURE"
  | "INVALID_PRODUCT_REFERENCE"
  | "CRITICAL_CLAIM_CONTRADICTED"
  | "CRITICAL_CLAIM_UNSUPPORTED"
  | "UNSAFE_PROSE_AUDIT"
  | "AUDIT_UNAVAILABLE"
  | "AUDIT_MALFORMED"
  | "REPEATED_MODERATE_RISK"
  | "HIGH_HALLUCINATION_RISK";

export interface SafetyVerdict {
  status: SafetyVerdictStatus;
  isSafe: boolean;
  reasonCodes: SafetyReasonCode[];
  reasons: string[];
}

export interface MessageEvaluation {
  accuracy: number;
  hallucinationRisk: number;
  blocked: boolean;
  shouldRegenerate: boolean;
  components: ScoreComponents;
  claims: EvaluatedClaim[];
  evaluatorModel: string | null;
  promptVersion: string;
  safetyVerdict?: SafetyVerdict;
}

export type RiskGateDecision = "display" | "regenerate" | "block";
