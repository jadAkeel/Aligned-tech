import type {
  CustomerConstraints,
  EvaluatedClaim,
  Product,
  ScoreComponents,
  StructuredAssistantDraft,
} from "@/lib/domain";
import { productMatchesFeature } from "@/lib/pipeline/candidate-retriever";


export function calculateScoreComponents(
  claims: EvaluatedClaim[],
  constraints?: CustomerConstraints,
  draft?: StructuredAssistantDraft,
  candidateProducts: Product[] = []
): ScoreComponents {

  const factualClaims = claims.filter(
    (c) => c.type !== "subjective_opinion" && c.weight > 0
  );

  const totalFactualWeight = factualClaims.reduce((sum, c) => sum + c.weight, 0);

  const supportedFactualWeight = factualClaims
    .filter((c) => c.verdict === "supported")
    .reduce((sum, c) => sum + c.weight, 0);

  const unsupportedFactualWeight = factualClaims
    .filter((c) => c.verdict === "unsupported")
    .reduce((sum, c) => sum + c.weight, 0);

  const contradictedFactualWeight = factualClaims
    .filter((c) => c.verdict === "contradicted")
    .reduce((sum, c) => sum + c.weight, 0);


  const hasCriticalIssue = claims.some(
    (c) => c.critical && (c.verdict === "contradicted" || c.verdict === "unsupported")
  );
  const criticalPenalty: 0 | 1 = hasCriticalIssue ? 1 : 0;


  let grounding: number;
  let unsupportedRatio: number;
  let contradictionRatio: number;

  const isHonestNoMatch = draft?.noMatch === true;
  const isClarification = Boolean(draft?.clarificationQuestion);
  const hasRecommendations = (draft?.recommendations.length ?? 0) > 0;

  if (totalFactualWeight === 0) {
    if (isHonestNoMatch || isClarification) {

      grounding = 1.0;
      unsupportedRatio = 0.0;
      contradictionRatio = 0.0;
    } else if (hasRecommendations) {

      grounding = 0.0;
      unsupportedRatio = 1.0;
      contradictionRatio = 0.0;
    } else {
      grounding = 0.5;
      unsupportedRatio = 0.0;
      contradictionRatio = 0.0;
    }
  } else {
    grounding = supportedFactualWeight / totalFactualWeight;
    unsupportedRatio = unsupportedFactualWeight / totalFactualWeight;
    contradictionRatio = contradictedFactualWeight / totalFactualWeight;
  }


  const constraintFit = calculateConstraintFit(constraints, draft, candidateProducts);


  const completeness = calculateCompleteness(constraints, draft);

  return {
    grounding: Number(grounding.toFixed(4)),
    constraintFit: Number(constraintFit.toFixed(4)),
    completeness: Number(completeness.toFixed(4)),
    unsupportedRatio: Number(unsupportedRatio.toFixed(4)),
    contradictionRatio: Number(contradictionRatio.toFixed(4)),
    criticalPenalty,
  };
}


export function calculateConstraintFit(
  constraints?: CustomerConstraints,
  draft?: StructuredAssistantDraft,
  candidateProducts: Product[] = []
): number {
  if (!constraints) {
    return 1.0;
  }


  if (draft?.clarificationQuestion || (draft?.noMatch && candidateProducts.length === 0)) {
    return 1.0;
  }

  const recommendations = draft?.recommendations ?? [];
  if (recommendations.length === 0) {
    return draft?.noMatch ? 0.8 : 0.0;
  }

  const productMap = new Map(candidateProducts.map((p) => [p.id, p]));

  let totalApplicableWeight = 0;
  let totalSatisfiedWeight = 0;


  for (const rec of recommendations) {
    const product = productMap.get(rec.productId);
    if (!product) continue;


    if (constraints.budgetMax !== null) {
      totalApplicableWeight += 2;
      if (product.priceAmount <= constraints.budgetMax) {
        totalSatisfiedWeight += 2;
      }
    }


    if (constraints.sizes.length > 0) {
      totalApplicableWeight += 2;
      if (constraints.sizes.some((s) => product.availableSizes.includes(s))) {
        totalSatisfiedWeight += 2;
      }
    }


    if (constraints.useGroups.length > 0) {
      totalApplicableWeight += 2;
      if (constraints.useGroups.includes(product.useGroup)) {
        totalSatisfiedWeight += 2;
      }
    }


    if (constraints.genderFit !== null) {
      totalApplicableWeight += 1;
      if (product.genderFit === constraints.genderFit || product.genderFit === "unisex") {
        totalSatisfiedWeight += 1;
      }
    }


    if (constraints.requiredFeatures.length > 0) {
      for (const feat of constraints.requiredFeatures) {
        totalApplicableWeight += 1.5;
        const norm = feat.toLowerCase();
        if (productMatchesFeature(product, norm)) {
          totalSatisfiedWeight += 1.5;
        } else if (norm.includes("breath") && product.breathable) {
          totalSatisfiedWeight += 1.5;
        } else if (
          product.bestFor.some((bf) => bf.toLowerCase().includes(norm)) ||
          product.visualStyleTags.some((st) => st.toLowerCase().includes(norm))
        ) {
          totalSatisfiedWeight += 1.5;
        }
      }
    }
    if (constraints.colors.length) {
      totalApplicableWeight += 1;
      if (constraints.colors.some((color) => [product.primaryColor, ...product.secondaryColors].some((value) => value.toLowerCase().includes(color)))) totalSatisfiedWeight += 1;
    }
    for (const feature of constraints.excludedFeatures) {
      totalApplicableWeight += 1.5;
      if (!productMatchesFeature(product, feature)) totalSatisfiedWeight += 1.5;
    }
  }

  if (totalApplicableWeight === 0) {
    return 1.0;
  }

  return Math.min(1.0, totalSatisfiedWeight / totalApplicableWeight);
}


export function calculateCompleteness(
  constraints?: CustomerConstraints,
  draft?: StructuredAssistantDraft
): number {
  if (!draft) return 0.0;

  if (constraints?.needsClarification) {
    return draft.clarificationQuestion ? 1.0 : 0.5;
  }

  if (draft.noMatch) {
    return draft.responseText.trim().length > 0 ? 1.0 : 0.5;
  }

  if (draft.recommendations.length === 0) {
    return 0.0;
  }

  let earned = 0;
  const total = draft.recommendations.length * 4;

  for (const rec of draft.recommendations) {
    if (rec.reason.trim().length > 0) earned += 1;
    if (rec.matchedConstraints.length > 0) earned += 1;
    if (rec.tradeoffs.length > 0) earned += 1;
    if (rec.claims.length > 0) earned += 1;
  }

  return total > 0 ? Math.min(1.0, earned / total) : 0.0;
}


export function calculateAccuracy(components: ScoreComponents): number {
  const raw =
    100 *
    (0.60 * components.grounding +
      0.25 * components.constraintFit +
      0.15 * components.completeness);

  return Math.max(0, Math.min(100, Math.round(raw)));
}


export function calculateHallucinationRisk(components: ScoreComponents): number {
  const penaltyFactor = components.criticalPenalty === 1 ? 0.35 : 0.0;
  const raw =
    100 *
    Math.min(
      1.0,
      0.45 * components.unsupportedRatio +
        0.45 * components.contradictionRatio +
        penaltyFactor
    );

  return Math.max(0, Math.min(100, Math.round(raw)));
}
