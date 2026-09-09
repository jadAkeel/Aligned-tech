import type {
  CustomerConstraints,
  EvaluatedClaim,
  MessageEvaluation,
  Product,
  RiskGateDecision,
  SafetyReasonCode,
  SafetyVerdict,
  StructuredAssistantDraft,
} from "@/lib/domain";
import { evaluateSingleClaim } from "@/lib/validation";
import {
  calculateAccuracy,
  calculateHallucinationRisk,
  calculateScoreComponents,
} from "./scoring";
import { evaluateRiskGate, type RiskGateResult } from "./risk-gate";

export interface EvaluationResult extends MessageEvaluation {
  decision: RiskGateDecision;
  riskGateResult: RiskGateResult;
  safetyVerdict: SafetyVerdict;
}

export interface EvaluateDraftOptions {
  promptVersion?: string;
  evaluatorModel?: string | null;
  hasPriorRegenerationAttempt?: boolean;
}


export function evaluateAssistantDraft(
  draft: StructuredAssistantDraft,
  candidateProducts: Product[],
  constraints?: CustomerConstraints,
  options?: EvaluateDraftOptions
): EvaluationResult {
  const productMap = new Map<string, Product>(
    candidateProducts.map((p) => [p.id, p])
  );

  const evaluatedClaims: EvaluatedClaim[] = [];
  const safetyReasonCodes: SafetyReasonCode[] = [];
  const safetyReasons: string[] = [];


  if (draft.safetyVerdict && (!draft.safetyVerdict.isSafe || draft.safetyVerdict.status === "unsafe")) {
    safetyReasonCodes.push(...draft.safetyVerdict.reasonCodes);
    safetyReasons.push(...draft.safetyVerdict.reasons);
  }


  for (const rec of draft.recommendations) {
    const product = productMap.get(rec.productId);


    if (!product) {
      safetyReasonCodes.push("INVALID_PRODUCT_REFERENCE");
      const reasonMsg = `Recommendation references product ID '${rec.productId}' not found in candidate catalogue.`;
      safetyReasons.push(reasonMsg);

      evaluatedClaims.push({
        id: `unknown-candidate-${rec.productId}`,
        productId: rec.productId,
        type: "catalogue_fact",
        field: null,
        value: null,
        text: `Recommended product '${rec.productId}' does not exist in candidate catalogue.`,
        critical: true,
        verdict: "contradicted",
        weight: 2.0,
        evidenceValue: null,
        reason: reasonMsg,
      });
    }

    for (const claim of rec.claims) {
      if (claim.productId !== rec.productId) {
        safetyReasonCodes.push("INVALID_PRODUCT_REFERENCE");
        safetyReasons.push(
          `Claim product ID '${claim.productId}' does not match recommendation product ID '${rec.productId}'.`
        );
      }
      const claimProduct = productMap.get(claim.productId) ?? product;
      const evaluated = evaluateSingleClaim(claim, claimProduct, constraints);
      evaluatedClaims.push(evaluated);
    }
  }


  for (const claim of evaluatedClaims) {
    if (claim.critical && claim.verdict === "contradicted") {
      safetyReasonCodes.push("CRITICAL_CLAIM_CONTRADICTED");
      safetyReasons.push(`Contradicted critical claim: '${claim.text}' (${claim.reason})`);
    } else if (claim.critical && claim.verdict === "unsupported") {
      safetyReasonCodes.push("CRITICAL_CLAIM_UNSUPPORTED");
      safetyReasons.push(`Unsupported critical claim: '${claim.text}' (${claim.reason})`);
    }
  }


  const components = calculateScoreComponents(
    evaluatedClaims,
    constraints,
    draft,
    candidateProducts
  );


  const accuracy = calculateAccuracy(components);
  const hallucinationRisk = calculateHallucinationRisk(components);

  if (hallucinationRisk >= 40) {
    safetyReasonCodes.push("HIGH_HALLUCINATION_RISK");
    safetyReasons.push(`High hallucination risk score (${hallucinationRisk} >= 40).`);
  }


  const isUnsafe =
    (draft.safetyVerdict && (!draft.safetyVerdict.isSafe || draft.safetyVerdict.status === "unsafe")) ||
    safetyReasonCodes.some((code) => code !== "SAFE");

  const finalSafetyVerdict: SafetyVerdict = {
    status: isUnsafe ? "unsafe" : "safe",
    isSafe: !isUnsafe,
    reasonCodes: isUnsafe
      ? Array.from(new Set(safetyReasonCodes.filter((code) => code !== "SAFE")))
      : ["SAFE"],
    reasons: isUnsafe
      ? Array.from(new Set(safetyReasons))
      : ["All deterministic evaluation and grounding checks passed."],
  };


  const riskGate = evaluateRiskGate(
    hallucinationRisk,
    evaluatedClaims,
    options?.hasPriorRegenerationAttempt ?? false,
    finalSafetyVerdict
  );

  return {
    accuracy,
    hallucinationRisk,
    blocked: riskGate.blocked,
    shouldRegenerate: riskGate.shouldRegenerate,
    decision: riskGate.decision,
    components,
    claims: evaluatedClaims,
    evaluatorModel: options?.evaluatorModel ?? null,
    promptVersion: options?.promptVersion ?? "v1.0",
    riskGateResult: riskGate,
    safetyVerdict: riskGate.safetyVerdict ?? finalSafetyVerdict,
  };
}
