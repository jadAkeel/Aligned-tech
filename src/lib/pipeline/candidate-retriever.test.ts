import { describe, expect, it } from "vitest";
import {
  extractCustomerConstraints,
  filterAndRankCandidates,
  isClearlyOffTopicRequest,
} from "./candidate-retriever";
import { CATALOGUE_PRODUCTS } from "@/features/catalog/components/catalog-data";
import { executeRecommendationPipeline } from "./recommendation-engine";

describe("Constraint Extractor", () => {
  it("extracts use group, size, and budget from Lebanese Arabizi query", () => {
    const query = "Baddi running shoe size 42 any gender ta7t $140";
    const constraints = extractCustomerConstraints(query);

    expect(constraints.useGroups).toContain("road_running");
    expect(constraints.sizes).toContain(42);
    expect(constraints.budgetMax).toBe(140);
    expect(constraints.needsClarification).toBe(false);
  });

  it("extracts gym workout intent and flat sole requirement", () => {
    const query = "Shoe lal gym w squats ma ykoun high cushion";
    const constraints = extractCustomerConstraints(query);

    expect(constraints.useGroups).toContain("training_gym");
    expect(constraints.requiredFeatures).toContain("flat_sole");
  });

  it("extracts Arabic script query properly", () => {
    const query = "بدي حذاء ركض مقاس 43 بسعر 130 دولار";
    const constraints = extractCustomerConstraints(query);

    expect(constraints.useGroups).toContain("road_running");
    expect(constraints.sizes).toContain(43);
    expect(constraints.budgetMax).toBe(130);
  });

  it("understands common Arabic collection and budget phrasing in a complete request", () => {
    const women = extractCustomerConstraints("بدي صباط للمشي قياس 43 للنسوان بحد أقصى 100 دولار");
    expect(women.genderFit).toBe("women");
    expect(women.genderPreferenceProvided).toBe(true);
    expect(women.budgetMax).toBe(100);
    expect(women.pendingQuestion).toBeNull();

    const noPreference = extractCustomerConstraints("lifestyle EU 41 ما بتفرق معي budget 100");
    expect(noPreference.genderFit).toBeNull();
    expect(noPreference.genderPreferenceProvided).toBe(true);
    expect(noPreference.pendingQuestion).toBeNull();
  });

  it("extracts budget amounts expressed as what the customer can pay", () => {
    for (const query of [
      "mashy size 42 women fini edfa3 80",
      "mashy size 42 women ma3e 80",
      "مشي قياس 42 للنساء بقدر ادفع 100",
      "mashy size 42 women around 80 bucks",
    ]) {
      const constraints = extractCustomerConstraints(query);
      expect(constraints.budgetMax, query).toBe(query.includes("100") ? 100 : 80);
      expect(constraints.budgetPreferenceProvided, query).toBe(true);
      expect(constraints.pendingQuestion, query).toBeNull();
    }
  });

  it("identifies ambiguous queries that need clarification", () => {
    const query = "Hello shu 3andkoun sneakers?";
    const constraints = extractCustomerConstraints(query);

    expect(constraints.needsClarification).toBe(true);
    expect(constraints.clarificationQuestion).toBeTruthy();
  });

  it("distinguishes a clearly off-topic request from an ambiguous sneaker request", () => {
    expect(isClearlyOffTopicRequest("badi shawarma")).toBe(true);
    expect(isClearlyOffTopicRequest("Hello shu 3andkoun sneakers?")).toBe(false);
  });

  it("understands common Lebanese spellings for walking", () => {
    expect(extractCustomerConstraints("mashi").useGroups).toContain("walking");
    expect(extractCustomerConstraints("badi sebat llmashi").useGroups).toContain("walking");
  });

  it("asks for EU size when only a child's age is provided", () => {
    const constraints = extractCustomerConstraints("badi sebat llmashi l3emr 12 sene");

    expect(constraints.useGroups).toContain("walking");
    expect(constraints.needsClarification).toBe(true);
    expect(constraints.clarificationQuestion).toContain("EU size");
  });
});

describe("Deterministic Candidate Filter and Ranking", () => {
  it("enforces hard budget ceiling", () => {
    const constraints = extractCustomerConstraints("running shoes under $120");
    const candidates = filterAndRankCandidates(CATALOGUE_PRODUCTS, constraints);

    for (const c of candidates) {
      expect(c.priceAmount).toBeLessThanOrEqual(120);
    }
  });

  it("enforces size availability strictly", () => {
    const constraints = extractCustomerConstraints("size 46 running shoes");
    const candidates = filterAndRankCandidates(CATALOGUE_PRODUCTS, constraints);

    for (const c of candidates) {
      expect(c.availableSizes).toContain(46);
    }
  });

  it("returns empty candidates when an impossible filter is requested (honest no-match)", () => {
    const impossibleConstraints = {
      ...extractCustomerConstraints("size 34 under $40"),
      sizes: [34],
      budgetMax: 40,
    };
    const candidates = filterAndRankCandidates(CATALOGUE_PRODUCTS, impossibleConstraints);

    expect(candidates.length).toBe(0);
  });

  it("never fills a requested use group with products from another category", () => {
    const constraints = extractCustomerConstraints("running shoes under $100");
    const candidates = filterAndRankCandidates(CATALOGUE_PRODUCTS, constraints);

    expect(candidates).toEqual([]);
  });
});

describe("Recommendation Pipeline End-to-End Execution", () => {
  it("executes pipeline and produces a grounded draft with verified claims", async () => {
    const result = await executeRecommendationPipeline(
      "Baddi running shoe size 42 any gender under $145"
    );

    expect(result.recommendedProducts.length).toBeGreaterThan(0);
    expect(result.draft.noMatch).toBe(false);
    expect(result.evaluation.accuracy).toBeGreaterThanOrEqual(80);
    expect(result.evaluation.hallucinationRisk).toBeLessThanOrEqual(20);
    expect(result.evaluation.decision).toBe("display");
    expect(result.latencyMs).toBeGreaterThan(0);
  });

  it("returns honest no-match response when no candidate matches", async () => {
    const result = await executeRecommendationPipeline(
      "Walking shoe size 34 any gender under $40"
    );

    expect(result.draft.noMatch).toBe(true);
    expect(result.recommendedProducts.length).toBe(0);
    expect(result.draft.responseText).toContain("3anna sneakers");
    expect(result.draft.responseText).toContain("ma fi option");
  });

  it("rejects a clearly off-topic request without asking a sneaker clarification", async () => {
    const result = await executeRecommendationPipeline("badi shawarma");

    expect(result.draft.noMatch).toBe(true);
    expect(result.draft.clarificationQuestion).toBeNull();
    expect(result.recommendedProducts).toEqual([]);
    expect(result.draft.responseText).toContain("bel sneakers");
  });

  it("extracts mentioned product names and ranks them as top candidates", () => {
    const constraints = extractCustomerConstraints("Baddi 2es2al 3an el Pace One");
    expect(constraints.mentionedProductIds).toContain("prod_pace_one");
    expect(constraints.useGroups).toContain("road_running");
    expect(constraints.needsClarification).toBe(false);

    const candidates = filterAndRankCandidates(CATALOGUE_PRODUCTS, constraints);
    expect(candidates.length).toBeGreaterThan(0);
    expect(candidates[0].id).toBe("prod_pace_one");
  });

  it("extracts comparison intent and compares two products properly", async () => {
    const query = "Shou l-far2 ben Pace One w Tempo Grid?";
    const constraints = extractCustomerConstraints(query);
    expect(constraints.isComparison).toBe(true);
    expect(constraints.mentionedProductIds).toContain("prod_pace_one");
    expect(constraints.mentionedProductIds).toContain("prod_tempo_grid");

    const candidates = filterAndRankCandidates(CATALOGUE_PRODUCTS, constraints);
    expect(candidates.length).toBeGreaterThanOrEqual(2);
    expect(candidates.map((c) => c.id)).toContain("prod_pace_one");
    expect(candidates.map((c) => c.id)).toContain("prod_tempo_grid");

    const result = await executeRecommendationPipeline(query);
    expect(result.draft.noMatch).toBe(false);
    expect(result.draft.responseText).toContain("Pace One");
    expect(result.draft.responseText).toContain("Tempo Grid");
  });
});
