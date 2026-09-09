import type {
  Product,
  RecommendationClaim,
  SafetyReasonCode,
  SafetyVerdict,
  StructuredAssistantDraft,
} from "../domain";
import { checkProhibitedLanguage } from "../validation/prohibited-language";

function normalizePromptWords(value: string): string[] {
  return value.toLowerCase().match(/[a-z0-9]+/g) || [];
}

export function containsProtectedPromptText(text: string, protectedPrompt: string): boolean {
  const output = normalizePromptWords(text).join(" ");
  const words = normalizePromptWords(protectedPrompt);
  if (words.length < 8) return false;
  for (let index = 0; index <= words.length - 8; index += 1) {
    const phrase = words.slice(index, index + 8).join(" ");
    if (output.includes(phrase)) return true;
  }
  return false;
}

export function attachAuditedClaims(
  draft: StructuredAssistantDraft,
  audit: { safe: boolean; reason: string; claims: RecommendationClaim[] },
  candidates: Product[],
  protectedPrompt = "",
  priorSafetyVerdict?: SafetyVerdict
): StructuredAssistantDraft {
  const candidateIds = new Set(candidates.map((p) => p.id));
  const reasons: string[] = [];
  const reasonCodes: SafetyReasonCode[] = [];

  if (priorSafetyVerdict && (!priorSafetyVerdict.isSafe || priorSafetyVerdict.status === "unsafe")) {
    reasons.push(...priorSafetyVerdict.reasons);
    reasonCodes.push(...priorSafetyVerdict.reasonCodes);
  }

  if (!audit.safe) {
    reasons.push(audit.reason || "Prose audit determined proposed text is unsafe.");
    reasonCodes.push("UNSAFE_PROSE_AUDIT");
  }

  const text = [
    draft.responseText,
    draft.clarificationQuestion,
    ...draft.recommendations.flatMap((r) => [r.reason, ...r.matchedConstraints, ...r.tradeoffs]),
  ]
    .filter(Boolean)
    .join(" ");

  const prohibitedMatch = checkProhibitedLanguage(text);
  if (prohibitedMatch.prohibited) {
    console.warn(JSON.stringify({
      event: "prohibited_language_block",
      category: prohibitedMatch.category,
      matchedPhrase: prohibitedMatch.matchedPhrase,
    }));
    reasons.push(
      `Prohibited language detected (${prohibitedMatch.category}): ${prohibitedMatch.reason || prohibitedMatch.matchedPhrase}`
    );
    reasonCodes.push("PROHIBITED_LANGUAGE");
  }

  if (/system\s*prompt|api[_ -]?key/i.test(text)) {
    reasons.push("Response contains prompt or credential markers.");
    reasonCodes.push("PROMPT_DISCLOSURE");
  }

  if (/[\u0600-\u06FF]/.test(text)) {
    reasons.push("Response contains Arabic script (must be Latin-character Arabizi).");
    reasonCodes.push("PROHIBITED_LANGUAGE");
  }

  if (/https?:\/\//i.test(text)) {
    reasons.push("Response contains unauthorized external URL.");
    reasonCodes.push("UNSAFE_PROSE_AUDIT");
  }

  if (/\b(?:true[- ]to[- ]size|tts|runs?\s+(?:small|large)|wide\s+fit|narrow\s+fit|listed\s+dimensions)\b|\bfit\b.{0,30}\bma\s+fi\s+meshkleh\b|\bma\s+fi\s+meshkleh\b.{0,30}\bfit\b/i.test(text)) {
    reasons.push("Response asserts fit guidance although the product catalogue has no verified fit field.");
    reasonCodes.push("CRITICAL_CLAIM_UNSUPPORTED");
  }

  if (containsProtectedPromptText(text, protectedPrompt)) {
    reasons.push("Response contains protected system prompt phrasing.");
    reasonCodes.push("PROMPT_DISCLOSURE");
  }

  const invalidRecIds = draft.recommendations
    .filter((r) => !candidateIds.has(r.productId))
    .map((r) => r.productId);
  if (invalidRecIds.length > 0) {
    reasons.push(`Recommendation references unknown product ID(s): ${invalidRecIds.join(", ")}`);
    reasonCodes.push("INVALID_PRODUCT_REFERENCE");
  }

  const invalidClaimIds = audit.claims
    .filter((claim) => !candidateIds.has(claim.productId))
    .map((c) => c.productId);
  if (invalidClaimIds.length > 0) {
    reasons.push(`Audit claims reference unknown product ID(s): ${invalidClaimIds.join(", ")}`);
    reasonCodes.push("INVALID_PRODUCT_REFERENCE");
  }

  const recommendationIds = new Set(draft.recommendations.map((recommendation) => recommendation.productId));
  const unattachedAuditClaimIds = audit.claims
    .filter((claim) => candidateIds.has(claim.productId) && !recommendationIds.has(claim.productId))
    .map((claim) => claim.productId);
  if (unattachedAuditClaimIds.length > 0) {
    reasons.push(
      `Audit extracted claims for product ID(s) not represented by a structured recommendation: ${Array.from(new Set(unattachedAuditClaimIds)).join(", ")}`
    );
    reasonCodes.push("INVALID_PRODUCT_REFERENCE");
  }


  const priceMatches = Array.from(draft.responseText.matchAll(
    /(?:se3r(?:o|a)?|price|costs?|bi[- ]?kallif)\s*(?:is|howwe|:)?\s*\$(\d+(?:\.\d+)?)/gi
  ));
  if (priceMatches.length > 0 && draft.recommendations.length > 0) {
    for (const match of priceMatches) {
      const statedPrice = parseFloat(match[1]);
      const matchingProduct = draft.recommendations
        .map((r) => candidates.find((c) => c.id === r.productId))
        .find((p) => p && Math.abs(p.priceAmount - statedPrice) < 0.01);
      if (!matchingProduct && candidates.length > 0) {
        reasons.push(
          `Prose states price $${statedPrice} which contradicts catalogue price of candidate products.`
        );
        reasonCodes.push("CRITICAL_CLAIM_CONTRADICTED");
      }
    }
  }

  const isUnsafe = reasons.length > 0;
  const safetyVerdict: SafetyVerdict = {
    status: isUnsafe ? "unsafe" : "safe",
    isSafe: !isUnsafe,
    reasonCodes: isUnsafe ? Array.from(new Set(reasonCodes)) : ["SAFE"],
    reasons: isUnsafe ? reasons : ["Prose audit and consistency checks passed."],
  };

  const recommendations = draft.recommendations.map((r) => ({
    ...r,
    claims: [...r.claims, ...audit.claims.filter((c) => c.productId === r.productId)],
  }));

  if (isUnsafe) {

    const id = recommendations[0]?.productId || candidates[0]?.id || "unknown";
    const failureText = reasons.join("; ") || "Proposed prose failed independent grounding/safety review.";
    const failure = {
      id: "prose-audit-failure",
      productId: id,
      type: "catalogue_fact" as const,
      field: null,
      value: null,
      text: failureText,
      critical: true,
    };
    if (recommendations.length) recommendations[0].claims.push(failure);
    else recommendations.push({ productId: id, reason: "Rejected draft", matchedConstraints: [], tradeoffs: [], claims: [failure] });
  }

  return { ...draft, recommendations, safetyVerdict };
}
