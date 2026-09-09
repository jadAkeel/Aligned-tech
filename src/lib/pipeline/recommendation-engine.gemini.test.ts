import { beforeEach, describe, expect, it, vi } from "vitest";
import { CATALOGUE_PRODUCTS } from "@/features/catalog/components/catalog-data";

const gemini = vi.hoisted(() => ({
  generateContent: vi.fn(),
}));

vi.mock("../gemini/client", () => ({
  classifyGeminiFailure: () => "MODEL_INVALID_OUTPUT",
  getGeminiCircuitFailure: () => null,
  getGeminiClient: () => ({ models: { generateContent: gemini.generateContent } }),
  isGeminiConfigured: () => true,
  isRetryableGeminiFailure: () => false,
  noteGeminiFailure: () => undefined,
}));

import { executeRecommendationPipeline } from "./recommendation-engine";

const product = CATALOGUE_PRODUCTS.find((item) => item.id === "prod_pace_one")!;

function draftResponse(price = product.priceAmount) {
  return {
    text: JSON.stringify({
      responseText: `Pace One se3ro $${price} USD w EU 42 mawjoud. Bra2ye howwe choice mratab lal running yalli wasafto.`,
      recommendations: [{
        productId: product.id,
        reason: "Mnasib lal road running w bi-lebbe el size wel budget.",
        matchedConstraints: ["EU 42 available", `Price $${price} USD`],
        tradeoffs: ["El fit el nehe2e lezim yentajarab abel el shira."],
        claims: [
          { id: "name", productId: product.id, type: "catalogue_fact", field: "name", value: product.name, text: "Pace One", critical: false },
          { id: "price", productId: product.id, type: "catalogue_fact", field: "priceAmount", value: price, text: `Price $${price} USD`, critical: true },
          { id: "size", productId: product.id, type: "catalogue_fact", field: "availableSizes", value: [42], text: "EU 42 available", critical: true },
          { id: "use", productId: product.id, type: "catalogue_fact", field: "useGroup", value: "road_running", text: "road running", critical: true },
        ],
      }],
      noMatch: false,
      clarificationQuestion: null,
    }),
    usageMetadata: { totalTokenCount: 100 },
  };
}

describe("Gemini recommendation display gate", () => {
  beforeEach(() => {
    gemini.generateContent.mockReset();
  });

  it("preserves verified natural Gemini prose instead of replacing it with a template", async () => {
    gemini.generateContent.mockResolvedValueOnce(draftResponse());

    const result = await executeRecommendationPipeline(
      "Baddi running shoe size 42 any gender under $145",
      CATALOGUE_PRODUCTS
    );

    expect(result.evaluation.decision).toBe("display");
    expect(result.draft.responseText).toContain("choice mratab lal running yalli wasafto");
    expect(result.draft.responseText).not.toContain("A2rab option la talabak");
    expect(result.isFallback).toBe(false);
    expect(gemini.generateContent).toHaveBeenCalledTimes(1);
  });

  it("shows a useful verified catalogue fallback while retaining a blocked evaluation", async () => {
    gemini.generateContent.mockResolvedValueOnce(draftResponse(1));

    const result = await executeRecommendationPipeline(
      "Baddi running shoe size 42 any gender under $145",
      CATALOGUE_PRODUCTS
    );

    expect(result.evaluation.decision).toBe("block");
    expect(result.draft.responseText).toContain("Bensahak b-Pace One lal running");
    expect(result.draft.responseText).not.toContain("3afwan, ma 2derna");
    expect(result.recommendedProducts.length).toBeGreaterThan(0);
    expect(result.isFallback).toBe(true);
    expect(gemini.generateContent).toHaveBeenCalledTimes(1);
  });
});
