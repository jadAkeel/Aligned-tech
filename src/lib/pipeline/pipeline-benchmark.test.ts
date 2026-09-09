import { beforeEach, describe, expect, it, vi } from "vitest";
import { CATALOGUE_PRODUCTS } from "@/features/catalog/components/catalog-data";
import { executeRecommendationPipeline } from "./recommendation-engine";
import { summarizeLatencySamples } from "./pipeline-telemetry";

const gemini = vi.hoisted(() => ({ generateContent: vi.fn() }));

vi.mock("../gemini/client", () => ({
  classifyGeminiFailure: () => "MODEL_INVALID_OUTPUT",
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
      responseText: `Pace One se3ro $${paceOne.priceAmount} USD w EU 42 mawjoud.`,
      recommendations: [
        {
          productId: paceOne.id,
          reason: "Mnasib lal road running.",
          matchedConstraints: [`Price $${paceOne.priceAmount} USD`],
          tradeoffs: ["El fit el nehe2e lezim yentajarab."],
          claims: [
            { id: "price", productId: paceOne.id, type: "catalogue_fact", field: "priceAmount", value: paceOne.priceAmount, text: `Price $${paceOne.priceAmount} USD`, critical: true },
            { id: "use", productId: paceOne.id, type: "catalogue_fact", field: "useGroup", value: "road_running", text: "road running", critical: true },
          ],
        },
      ],
      noMatch: false,
      clarificationQuestion: null,
    }),
    usageMetadata: { totalTokenCount: 100 },
  };
}

/**
 * Local mocked benchmark (no production traffic, no real Gemini calls).
 * Measures pipeline latencyMs across a fixed fixture set and reports
 * p50/p95, provider call counts, and correctness pass rate.
 */
describe("mocked pipeline benchmark (fixtures only)", () => {
  beforeEach(() => {
    gemini.generateContent.mockReset();
    gemini.generateContent.mockResolvedValue(validDraftResponse());
  });

  it("reports latency summary, provider calls, and correctness without flaky time assertions", async () => {
    const fixtures: Array<{ message: string; expectProducts: boolean }> = [
      { message: "shu se3er Pace One?", expectProducts: true },
      { message: "Baddi running shoe size 42 any gender under $145", expectProducts: true },
      { message: "Compare Pace One vs Tempo Grid", expectProducts: true },
      { message: "baddi sebat lal raked", expectProducts: false },
      { message: "running shoes size 42 any gender under $100", expectProducts: false },
    ];

    const latencies: number[] = [];
    let semanticCalls = 0;
    let mainCalls = 0;
    let correct = 0;

    for (const fixture of fixtures) {
      gemini.generateContent.mockClear();
      const result = await executeRecommendationPipeline(fixture.message, CATALOGUE_PRODUCTS);
      latencies.push(result.latencyMs);
      semanticCalls += result.providerCalls?.semantic ?? 0;
      mainCalls += result.providerCalls?.main ?? 0;

      const hasProducts = result.recommendedProducts.length > 0;
      if (hasProducts === fixture.expectProducts) correct += 1;

      // Grounding guard: every run must produce finite stage timings.
      for (const value of Object.values(result.stages ?? {})) {
        expect(Number.isFinite(value)).toBe(true);
      }
    }

    const summary = summarizeLatencySamples(latencies);
    console.info(
      JSON.stringify({
        event: "pipeline_mocked_benchmark",
        fixtures: fixtures.length,
        p50: summary.p50,
        p95: summary.p95,
        p99: summary.p99,
        semanticCalls,
        mainCalls,
        correctness: `${correct}/${fixtures.length}`,
      }),
    );

    expect(summary.count).toBe(fixtures.length);
    expect(correct).toBe(fixtures.length);
    // Fast-path fixture ("shu se3er Pace One?") must save a main generation call.
    expect(mainCalls).toBeLessThan(fixtures.length);
  });
});
