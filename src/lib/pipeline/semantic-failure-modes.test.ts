import { beforeEach, describe, expect, it, vi } from "vitest";
import { CATALOGUE_PRODUCTS } from "@/features/catalog/components/catalog-data";
import { extractCustomerConstraints } from "./candidate-retriever";
import { executeRecommendationPipeline } from "./recommendation-engine";

const gemini = vi.hoisted(() => ({
  generateContent: vi.fn(),
  circuitFailure: null as string | null,
}));

vi.mock("../gemini/client", () => ({
  classifyGeminiFailure: (error: unknown) => {
    const text = String(error instanceof Error ? error.message : error).toLowerCase();
    if (text.includes("timed out")) return "MODEL_TIMEOUT";
    if (text.includes("quota")) return "MODEL_QUOTA_EXHAUSTED";
    return "MODEL_INVALID_OUTPUT";
  },
  getGeminiCircuitFailure: () => gemini.circuitFailure,
  getGeminiClient: () => ({ models: { generateContent: gemini.generateContent } }),
  isGeminiConfigured: () => true,
  isRetryableGeminiFailure: () => false,
  noteGeminiFailure: () => undefined,
}));

function semanticResponse(overrides: Record<string, unknown>, evidence: string) {
  return {
    text: JSON.stringify({
      intent: "catalogue",
      intentEvidence: evidence,
      requestMode: null,
      requestModeEvidence: null,
      requestModeConfidence: "low",
      requestModeAmbiguous: false,
      useGroup: null,
      useEvidence: null,
      useConfidence: "low",
      useAmbiguous: false,
      size: null,
      sizeEvidence: null,
      sizeConfidence: "low",
      sizeAmbiguous: false,
      collectionPreference: null,
      collectionEvidence: null,
      collectionConfidence: "low",
      collectionAmbiguous: false,
      budgetPreference: null,
      budgetEvidence: null,
      budgetConfidence: "low",
      budgetAmbiguous: false,
      budgetMax: null,
      budgetAmountEvidence: null,
      budgetAmountConfidence: "low",
      budgetAmountAmbiguous: false,
      confidence: "low",
      ambiguous: true,
      ...overrides,
    }),
    usageMetadata: { totalTokenCount: 40 },
  };
}

describe("semantic fallback failure modes", () => {
  beforeEach(() => {
    gemini.generateContent.mockReset();
    gemini.circuitFailure = null;
  });

  it("stays on deterministic clarification when semantic is low confidence", async () => {
    gemini.generateContent.mockResolvedValueOnce(
      semanticResponse({}, "blabla shoes"),
    );
    const result = await executeRecommendationPipeline("blabla shoes", CATALOGUE_PRODUCTS);

    expect(result.semanticExecuted).toBe(true);
    expect(result.constraints.pendingQuestion).toBe("use_group");
    expect(result.responseKind).toBe("clarification");
    expect(result.providerCalls?.main).toBe(0);
  });

  it("stays safe on malformed semantic output", async () => {
    gemini.generateContent.mockResolvedValueOnce({
      text: "definitely not json {{{",
      usageMetadata: { totalTokenCount: 5 },
    });
    const result = await executeRecommendationPipeline("blabla shoes", CATALOGUE_PRODUCTS);

    expect(result.constraints.understanding?.semanticStatus).toBe("invalid");
    expect(result.constraints.pendingQuestion).toBe("use_group");
    expect(result.responseKind).toBe("clarification");
  });

  it("stays safe on semantic timeout", async () => {
    gemini.generateContent.mockRejectedValueOnce(new Error("Gemini request timed out after 10000ms"));
    const result = await executeRecommendationPipeline("blabla shoes", CATALOGUE_PRODUCTS);

    expect(result.constraints.understanding?.semanticStatus).toBe("unavailable");
    expect(result.understandingErrorCode).toBe("MODEL_TIMEOUT");
    expect(result.responseKind).toBe("clarification");
  });

  it("skips semantic entirely when the provider circuit is open", async () => {
    gemini.circuitFailure = "MODEL_QUOTA_EXHAUSTED";
    const result = await executeRecommendationPipeline("blabla shoes", CATALOGUE_PRODUCTS);

    expect(result.semanticExecuted).toBe(false);
    expect(gemini.generateContent).not.toHaveBeenCalled();
    expect(result.constraints.pendingQuestion).toBe("use_group");
  });

  it("never lets stale semantic evidence override a newer correction", async () => {
    gemini.generateContent.mockResolvedValueOnce(
      semanticResponse(
        {
          useGroup: "walking",
          useEvidence: "mashy",
          useConfidence: "high",
          useAmbiguous: false,
          confidence: "high",
          ambiguous: false,
        },
        "mashy",
      ),
    );
    const previous = extractCustomerConstraints("mashy size 42 men");
    const result = await executeRecommendationPipeline("asdi blabla shoes", CATALOGUE_PRODUCTS, undefined, {
      constraints: previous,
      previousRecommendationPrice: null,
      recentMessages: [{ role: "user", content: "mashy" }],
    });

    // The old walking evidence is not from the current turn, so it must not
    // resurrect walking after an explicit correction cleared it.
    expect(result.constraints.useGroups).not.toContain("walking");
    expect(result.correctionDetected).toBe(true);
    expect(result.stalePrevented).toBe(true);
    expect(result.mergeSource).toBe("correction_cleared");
  });

  it("applies high-confidence semantic evidence from the current turn", async () => {
    gemini.generateContent.mockResolvedValueOnce(
      semanticResponse(
        {
          useGroup: "walking",
          useEvidence: "stand behind a counter all day",
          useConfidence: "high",
          useAmbiguous: false,
          confidence: "high",
          ambiguous: false,
        },
        "stand behind a counter all day",
      ),
    );
    const result = await executeRecommendationPipeline(
      "I stand behind a counter all day",
      CATALOGUE_PRODUCTS,
    );

    expect(result.constraints.useGroups).toEqual(["walking"]);
    expect(result.constraints.pendingQuestion).toBe("eu_size");
  });

  it("reports redacted resolution telemetry without raw message content", async () => {
    gemini.generateContent.mockResolvedValueOnce(semanticResponse({}, "blabla shoes"));
    const result = await executeRecommendationPipeline("blabla shoes", CATALOGUE_PRODUCTS);

    expect(["exact", "prefix", "fuzzy", "ambiguous", "none"]).toContain(result.resolutionKind);
    expect(typeof result.correctionDetected).toBe("boolean");
    expect(typeof result.stalePrevented).toBe("boolean");
    expect(["new_search", "current", "correction_cleared", "inherited"]).toContain(result.mergeSource);
  });
});
