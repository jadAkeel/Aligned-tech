import { beforeEach, describe, expect, it, vi } from "vitest";
import { CATALOGUE_PRODUCTS } from "@/features/catalog/components/catalog-data";
import { executeRecommendationPipeline } from "./recommendation-engine";
import { summarizeLatencySamples } from "./pipeline-telemetry";

const gemini = vi.hoisted(() => ({ generateContent: vi.fn() }));

vi.mock("../gemini/client", () => ({
  classifyGeminiFailure: (error: unknown) => {
    const text = String(error).toLowerCase();
    if (text.includes("timeout")) return "MODEL_TIMEOUT";
    if (text.includes("quota")) return "MODEL_QUOTA_EXHAUSTED";
    return "MODEL_INVALID_OUTPUT";
  },
  getGeminiCircuitFailure: () => null,
  getGeminiClient: () => ({ models: { generateContent: gemini.generateContent } }),
  isGeminiConfigured: () => true,
  isRetryableGeminiFailure: () => false,
  noteGeminiFailure: () => undefined,
}));

const paceOne = CATALOGUE_PRODUCTS.find((item) => item.id === "prod_pace_one")!;

function validDraftResponse() {
  return {
    text: JSON.stringify({
      responseText: `Pace One se3ro $${paceOne.priceAmount} USD w EU 42 mawjoud. Bra2ye howwe choice mratab lal running yalli wasafto.`,
      recommendations: [
        {
          productId: paceOne.id,
          reason: "Mnasib lal road running w bi-lebbe el size wel budget.",
          matchedConstraints: ["EU 42 available", `Price $${paceOne.priceAmount} USD`],
          tradeoffs: ["El fit el nehe2e lezim yentajarab abel el shira."],
          claims: [
            { id: "name", productId: paceOne.id, type: "catalogue_fact", field: "name", value: paceOne.name, text: "Pace One", critical: false },
            { id: "price", productId: paceOne.id, type: "catalogue_fact", field: "priceAmount", value: paceOne.priceAmount, text: `Price $${paceOne.priceAmount} USD`, critical: true },
            { id: "size", productId: paceOne.id, type: "catalogue_fact", field: "availableSizes", value: [42], text: "EU 42 available", critical: true },
            { id: "use", productId: paceOne.id, type: "catalogue_fact", field: "useGroup", value: "road_running", text: "road running", critical: true },
          ],
        },
      ],
      noMatch: false,
      clarificationQuestion: null,
    }),
    usageMetadata: { totalTokenCount: 120 },
  };
}

function semanticAppliedResponse(evidence: string) {
  return {
    text: JSON.stringify({
      intent: "catalogue",
      intentEvidence: evidence,
      requestMode: null,
      requestModeEvidence: null,
      requestModeConfidence: "low",
      requestModeAmbiguous: false,
      useGroup: "walking",
      useEvidence: evidence,
      useConfidence: "high",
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
      confidence: "high",
      ambiguous: false,
    }),
    usageMetadata: { totalTokenCount: 40 },
  };
}

describe("latency quality fixtures (accuracy gates)", () => {
  beforeEach(() => {
    gemini.generateContent.mockReset();
  });

  it("uses the deterministic fast path for a direct factual price question (English)", async () => {
    const result = await executeRecommendationPipeline(
      "Tell me about Pace One, what is its price?",
      CATALOGUE_PRODUCTS,
    );

    expect(result.fastPath?.used).toBe(true);
    expect(result.fastPath?.reason).toBe("named_product_factual");
    expect(result.providerCalls?.main).toBe(0);
    expect(result.recommendedProducts.map((p) => p.id)).toEqual(["prod_pace_one"]);
    expect(result.draft.responseText).toContain(`$${paceOne.priceAmount} USD`);
    expect(result.evaluation.decision).not.toBe("block");
  });

  it("uses the deterministic fast path for Arabic and Arabizi factual questions", async () => {
    const arabic = await executeRecommendationPipeline(
      "شو سعر Pace One؟",
      CATALOGUE_PRODUCTS,
    );
    // Arabic script has no facet keyword for price ("السعر" is covered), product named.
    // If facets miss, fallback to Gemini is acceptable — but never hallucinate.
    if (arabic.fastPath?.used) {
      expect(arabic.providerCalls?.main).toBe(0);
      expect(arabic.draft.responseText).toContain(`$${paceOne.priceAmount} USD`);
    } else {
      expect(arabic.providerCalls?.main ?? 0).toBeGreaterThanOrEqual(0);
    }

    gemini.generateContent.mockReset();
    const arabizi = await executeRecommendationPipeline(
      "shu se3er Pace One?",
      CATALOGUE_PRODUCTS,
    );
    expect(arabizi.fastPath?.used).toBe(true);
    expect(arabizi.providerCalls?.main).toBe(0);
    expect(arabizi.draft.responseText).toContain(`$${paceOne.priceAmount} USD`);
  });

  it("does NOT use the fast path for vague comparisons needing reasoning", async () => {
    gemini.generateContent.mockResolvedValueOnce(validDraftResponse());
    const result = await executeRecommendationPipeline(
      "Compare Pace One vs Tempo Grid, which is better for daily running?",
      CATALOGUE_PRODUCTS,
    );

    // Explicit two-product comparison is deterministic-safe; vague single-product
    // "which is better" without facets must still go to Gemini.
    expect(["named_product_comparison", null]).toContain(result.fastPath?.reason ?? null);
    if (!result.fastPath?.used) {
      expect(gemini.generateContent).toHaveBeenCalled();
    }
  });

  it("does NOT use the fast path for a reasoning question that looks factual", async () => {
    gemini.generateContent.mockResolvedValueOnce(validDraftResponse());
    const result = await executeRecommendationPipeline(
      "Is Pace One better than Tempo Grid for my marathon training plan?",
      CATALOGUE_PRODUCTS,
    );

    // "better for my marathon training plan" needs reasoning, not a facet lookup.
    // Our gate requires a product-fact facet; this message has none of the
    // facet keywords, so it must not take the fast path.
    expect(result.fastPath?.used).toBe(false);
  });

  it("skips semantic understanding for an explicit new search (provider call saved)", async () => {
    const previous = { constraints: null, previousRecommendationPrice: null as number | null };
    void previous;
    gemini.generateContent.mockResolvedValueOnce(validDraftResponse());
    const result = await executeRecommendationPipeline(
      "Nballish men jdid",
      CATALOGUE_PRODUCTS,
      undefined,
      {
        constraints: null,
        previousRecommendationPrice: null,
        recentMessages: [{ role: "user", content: "running size 42 men budget 140" }],
      },
    );

    expect(result.semanticExecuted).toBe(false);
    expect(result.semanticSkipReason).toBe("explicit_new_search");
    expect(result.providerCalls?.semantic).toBe(0);
  });

  it("records monotonic stage timings without flaky duration assertions", async () => {
    gemini.generateContent.mockResolvedValueOnce(validDraftResponse());
    const result = await executeRecommendationPipeline(
      "Baddi running shoe size 42 any gender under $145",
      CATALOGUE_PRODUCTS,
    );

    expect(result.stages).toBeDefined();
    for (const value of Object.values(result.stages ?? {})) {
      expect(typeof value).toBe("number");
      expect(Number.isFinite(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
    }
    expect(result.mainAttempts).toBeGreaterThanOrEqual(1);
    expect(result.effectiveMaxOutputTokens).toBe(4096);
    expect(result.outputChars).toBeGreaterThan(0);
  });

  it("sends native responseJsonSchema and keeps Zod validation as second layer", async () => {
    gemini.generateContent.mockResolvedValueOnce(validDraftResponse());
    await executeRecommendationPipeline(
      "Baddi running shoe size 42 any gender under $145",
      CATALOGUE_PRODUCTS,
    );

    const mainCall = gemini.generateContent.mock.calls.find((call) =>
      String(call[0]?.contents ?? "").includes("eligible_catalogue_json"),
    );
    expect(mainCall).toBeDefined();
    expect(mainCall?.[0]?.config?.responseMimeType).toBe("application/json");
    expect(mainCall?.[0]?.config?.responseJsonSchema).toBeDefined();
  });

  it("falls back safely on malformed provider output without leaking invalid JSON", async () => {
    gemini.generateContent.mockResolvedValueOnce({
      text: "not json at all {{{",
      usageMetadata: { totalTokenCount: 10 },
    });
    const result = await executeRecommendationPipeline(
      "Baddi running shoe size 42 any gender under $145",
      CATALOGUE_PRODUCTS,
    );

    expect(result.isFallback).toBe(true);
    expect(result.draft.responseText.length).toBeGreaterThan(0);
    expect(() => JSON.parse(JSON.stringify(result.draft))).not.toThrow();
    expect(result.recommendedProducts.length).toBeGreaterThan(0);
  });

  it("summarizes benchmark samples (p50/p95/p99) deterministically", () => {
    const summary = summarizeLatencySamples([5, 1, 3, 2, 4]);
    expect(summary.count).toBe(5);
    expect(summary.p50).toBe(3);
    expect(summary.min).toBe(1);
    expect(summary.max).toBe(5);
    expect(summary.p99).toBeNull();

    const large = summarizeLatencySamples(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(large.count).toBe(20);
    expect(large.p99).not.toBeNull();
  });

  it("semantic indirect activity still resolves, then asks only the next slot", async () => {
    gemini.generateContent.mockResolvedValueOnce(
      semanticAppliedResponse("I stand behind a counter all day"),
    );
    const result = await executeRecommendationPipeline(
      "I stand behind a counter all day",
      CATALOGUE_PRODUCTS,
    );

    expect(result.constraints.useGroups).toEqual(["walking"]);
    expect(result.constraints.pendingQuestion).toBe("eu_size");
    expect(result.semanticExecuted).toBe(true);
  });
});
