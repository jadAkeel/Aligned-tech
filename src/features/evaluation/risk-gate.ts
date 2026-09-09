import type {
  EvaluatedClaim,
  RiskGateDecision,
  SafetyReasonCode,
  SafetyVerdict,
} from "@/lib/domain";

export interface RiskGateResult {
  decision: RiskGateDecision;
  blocked: boolean;
  shouldRegenerate: boolean;
  reasons: string[];
  fallbackResponse?: string;
  safetyVerdict?: SafetyVerdict;
}

export const SAFE_FALLBACK_ARABIZI =
  "3azerne, ma edert et2akkad men ma3loumet el catalogue 100%. Fik tjarreb tdayye2 el talab aw t2ellna chou beddak bel zabt ta nse3dak ahsan.";

function buildUnsafeVerdict(
  reasonCodes: SafetyReasonCode[],
  reasons: string[],
  previous?: SafetyVerdict
): SafetyVerdict {
  const previousWasUnsafe = previous && (!previous.isSafe || previous.status === "unsafe");
  return {
    status: "unsafe",
    isSafe: false,
    reasonCodes: Array.from(new Set([
      ...(previousWasUnsafe ? previous.reasonCodes.filter((code) => code !== "SAFE") : []),
      ...reasonCodes,
    ])),
    reasons: Array.from(new Set([...(previousWasUnsafe ? previous.reasons : []), ...reasons])),
  };
}


export function evaluateRiskGate(
  hallucinationRisk: number,
  claims: EvaluatedClaim[],
  hasPriorRegenerationAttempt: boolean = false,
  safetyVerdict?: SafetyVerdict
): RiskGateResult {
  const reasons: string[] = [];


  if (safetyVerdict && (!safetyVerdict.isSafe || safetyVerdict.status === "unsafe")) {
    const verdictReasons =
      safetyVerdict.reasons.length > 0
        ? safetyVerdict.reasons
        : ["Draft failed safety verification."];
    reasons.push(...verdictReasons);

    return {
      decision: "block",
      blocked: true,
      shouldRegenerate: false,
      reasons,
      fallbackResponse: SAFE_FALLBACK_ARABIZI,
      safetyVerdict: buildUnsafeVerdict(safetyVerdict.reasonCodes, reasons, safetyVerdict),
    };
  }


  const criticalFailures = claims.filter(
    (c) => c.critical && (c.verdict === "contradicted" || c.verdict === "unsupported")
  );

  if (criticalFailures.length > 0) {
    const claimDetails = criticalFailures
      .map((c) => `'${c.text}' [${c.verdict}] (${c.reason})`)
      .join("; ");
    reasons.push(`Critical claim failure: ${claimDetails}`);

    const derivedVerdict = buildUnsafeVerdict(
      criticalFailures.map((claim) =>
        claim.verdict === "contradicted"
          ? "CRITICAL_CLAIM_CONTRADICTED"
          : "CRITICAL_CLAIM_UNSUPPORTED"
      ),
      reasons,
      safetyVerdict
    );

    return {
      decision: "block",
      blocked: true,
      shouldRegenerate: false,
      reasons,
      fallbackResponse: SAFE_FALLBACK_ARABIZI,
      safetyVerdict: derivedVerdict,
    };
  }


  if (hallucinationRisk <= 15) {
    reasons.push(`Risk score within safe threshold (${hallucinationRisk} <= 15).`);
    return {
      decision: "display",
      blocked: false,
      shouldRegenerate: false,
      reasons,
      safetyVerdict: safetyVerdict ?? {
        status: "safe",
        isSafe: true,
        reasonCodes: ["SAFE"],
        reasons,
      },
    };
  }


  if (hallucinationRisk <= 39) {
    if (hasPriorRegenerationAttempt) {

      reasons.push(
        `Risk score moderate (${hallucinationRisk}), but already attempted regeneration. Escalating to block.`
      );
      return {
        decision: "block",
        blocked: true,
        shouldRegenerate: false,
        reasons,
        fallbackResponse: SAFE_FALLBACK_ARABIZI,
        safetyVerdict: buildUnsafeVerdict(
          ["REPEATED_MODERATE_RISK"],
          reasons,
          safetyVerdict
        ),
      };
    }

    reasons.push(
      `Moderate hallucination risk (${hallucinationRisk} in range 16-39). Candidate for single regeneration.`
    );
    return {
      decision: "regenerate",
      blocked: false,
      shouldRegenerate: true,
      reasons,
      safetyVerdict: safetyVerdict ?? {
        status: "safe",
        isSafe: true,
        reasonCodes: ["SAFE"],
        reasons,
      },
    };
  }


  reasons.push(
    `High hallucination risk (${hallucinationRisk} >= 40). Response blocked.`
  );
  return {
    decision: "block",
    blocked: true,
    shouldRegenerate: false,
    reasons,
    fallbackResponse: SAFE_FALLBACK_ARABIZI,
    safetyVerdict: buildUnsafeVerdict(
      ["HIGH_HALLUCINATION_RISK"],
      reasons,
      safetyVerdict
    ),
  };
}
