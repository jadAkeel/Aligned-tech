import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CATALOGUE_PRODUCTS } from "@/features/catalog/components/catalog-data";
import {
  classifyConversationIntent,
  extractCustomerConstraints,
  filterAndRankCandidates,
  mergeCustomerConstraints,
} from "./candidate-retriever";
import { executeRecommendationPipeline } from "./recommendation-engine";
import { customerConstraintsSchema } from "@/lib/validation/schemas";

beforeEach(() => vi.stubEnv("GEMINI_API_KEY", ""));
afterEach(() => vi.unstubAllEnvs());

describe("Lebanese footwear intent regression corpus", () => {
  it.each([
    "badi sebat 3askri",
    "badi sabat 3askari",
    "badi sobat lal jeish",
    "badi spadrine military",
    "badi bottine combat",
    "بدي صباط عسكري",
    "بدي حذاء للجيش",
    "بدي جزمة عسكرية",
    "military shoes",
    "combat footwear",
  ])("classifies unsupported footwear: %s", (input) => {
    expect(classifyConversationIntent(input)).toBe("unsupported_footwear");
  });

  it.each([
    ["badi spadrine lal raked", "road_running"],
    ["بدي سبادرين للركض", "road_running"],
    ["badi sbat lal rakd", "road_running"],
    ["trainers for rkud", "road_running"],
    ["badi sobat lal mashi", "walking"],
    ["shoes lal lifting", "training_gym"],
    ["sneakers casual", "lifestyle_casual"],
    ["trainers lal hiking", "trail_outdoor"],
    ["shoes lal basketball", "court_basketball"],
    ["retro skate shoes", "skate_retro"],
  ] as const)("extracts %s as %s", (input, useGroup) => {
    expect(extractCustomerConstraints(input).useGroups).toContain(useGroup);
  });
});

describe("required progressive shopping profile", () => {
  it.each([
    ["80", 80],
    ["85", 85],
    ["100", 100],
    ["١٢٠", 120],
  ] as const)("treats a bare numeric reply as the requested budget: %s", (reply, expectedBudget) => {
    const previous = extractCustomerConstraints("walking size 45 men");
    const merged = mergeCustomerConstraints(
      extractCustomerConstraints(reply),
      previous,
      reply,
    );

    expect(previous.pendingQuestion).toBe("budget");
    expect(merged.sizes).toEqual([45]);
    expect(merged.budgetMax).toBe(expectedBudget);
    expect(merged.budgetPreferenceProvided).toBe(true);
    expect(merged.pendingQuestion).toBeNull();
  });

  it("handles the reported walking flow like a salesperson with catalogue context", async () => {
    const first = await executeRecommendationPipeline("badi shoes sizze 45", CATALOGUE_PRODUCTS);
    const second = await executeRecommendationPipeline("mashy", CATALOGUE_PRODUCTS, undefined, {
      constraints: first.constraints,
      previousRecommendationPrice: null,
    });
    const third = await executeRecommendationPipeline("men", CATALOGUE_PRODUCTS, undefined, {
      constraints: second.constraints,
      previousRecommendationPrice: null,
    });
    const fourth = await executeRecommendationPipeline("80", CATALOGUE_PRODUCTS, undefined, {
      constraints: third.constraints,
      previousRecommendationPrice: null,
    });

    expect(first.constraints.pendingQuestion).toBe("use_group");
    expect(second.constraints.pendingQuestion).toBe("gender");
    expect(third.constraints.pendingQuestion).toBe("budget");
    expect(fourth.constraints.budgetMax).toBe(80);
    expect(fourth.responseKind).toBe("no_match");
    expect(fourth.draft.responseText).toContain("Longway");
    expect(fourth.draft.responseText).toContain("$135");
    expect(fourth.draft.responseText).not.toContain("Ma 3andna model");
  });

  it("keeps legacy persisted explicit gender and budget values resolved", () => {
    const parsed = customerConstraintsSchema.parse({
      useGroups: ["walking"],
      budgetMax: 120,
      currency: "USD",
      sizes: [42],
      colors: [],
      genderFit: "men",
      requiredFeatures: [],
      excludedFeatures: [],
      needsClarification: false,
      clarificationQuestion: null,
    });
    expect(parsed.genderPreferenceProvided).toBe(true);
    expect(parsed.budgetPreferenceProvided).toBe(true);
  });

  it.each([
    ["baddi sebat", "use_group"],
    ["baddi sebat lal raked", "eu_size"],
    ["baddi sebat lal raked size 42", "gender"],
    ["baddi sebat lal raked size 42 men", "budget"],
  ] as const)("asks the next single field for %s", (input, pendingQuestion) => {
    const constraints = extractCustomerConstraints(input);
    expect(constraints.needsClarification).toBe(true);
    expect(constraints.pendingQuestion).toBe(pendingQuestion);
  });

  it.each([
    "any gender",
    "ma bihemne",
    "ما بهمني",
  ])("resolves an explicit no-preference gender: %s", (input) => {
    expect(extractCustomerConstraints(input).genderPreferenceProvided).toBe(true);
  });

  it("does not offer or accept unisex as a customer collection preference", () => {
    const constraints = extractCustomerConstraints("walking size 42 unisex any budget");

    expect(constraints.genderPreferenceProvided).toBe(false);
    expect(constraints.pendingQuestion).toBe("gender");
    expect(constraints.clarificationQuestion).not.toMatch(/unisex/i);
  });

  it.each([
    "any budget",
    "no fixed budget",
    "ma fi budget",
    "ma 3ande budget mo3ayan",
    "ما في ميزانية محددة",
  ])("resolves an explicit no-maximum budget: %s", (input) => {
    const constraints = extractCustomerConstraints(input);
    expect(constraints.budgetPreferenceProvided).toBe(true);
    expect(constraints.budgetMax).toBeNull();
  });

  it("persists all resolved fields across turns without asking again", () => {
    const use = extractCustomerConstraints("baddi sebat lal raked");
    const size = mergeCustomerConstraints(extractCustomerConstraints("42"), use, "42");
    const gender = mergeCustomerConstraints(extractCustomerConstraints("any gender"), size, "any gender");
    const budget = mergeCustomerConstraints(extractCustomerConstraints("ma fi budget"), gender, "ma fi budget");

    expect(size.pendingQuestion).toBe("gender");
    expect(gender.pendingQuestion).toBe("budget");
    expect(budget.needsClarification).toBe(false);
  });

  it("completes the four-field profile through pipeline turns in order", async () => {
    const first = await executeRecommendationPipeline("baddi sebat lal raked", CATALOGUE_PRODUCTS);
    expect(first.constraints.pendingQuestion).toBe("eu_size");

    const second = await executeRecommendationPipeline("42", CATALOGUE_PRODUCTS, undefined, {
      constraints: first.constraints,
      previousRecommendationPrice: null,
    });
    expect(second.constraints.pendingQuestion).toBe("gender");

    const third = await executeRecommendationPipeline("ma bihemne", CATALOGUE_PRODUCTS, undefined, {
      constraints: second.constraints,
      previousRecommendationPrice: null,
    });
    expect(third.constraints.pendingQuestion).toBe("budget");

    const fourth = await executeRecommendationPipeline("ma fi budget", CATALOGUE_PRODUCTS, undefined, {
      constraints: third.constraints,
      previousRecommendationPrice: null,
    });
    expect(fourth.constraints.pendingQuestion).toBeNull();
    expect(fourth.responseKind).toBe("recommendation");
    expect(fourth.recommendedProducts.length).toBeGreaterThan(0);
  });

  it("replaces corrected values and preserves explicitly cleared preferences", () => {
    const previous = extractCustomerConstraints("running size 42 men under $140");
    const corrected = mergeCustomerConstraints(
      extractCustomerConstraints("actually lifestyle size 43 any gender any budget forget the colour"),
      { ...previous, colors: ["white"] },
      "actually lifestyle size 43 any gender any budget forget the colour",
    );

    expect(corrected.useGroups).toEqual(["lifestyle_casual"]);
    expect(corrected.sizes).toEqual([43]);
    expect(corrected.genderFit).toBeNull();
    expect(corrected.genderPreferenceProvided).toBe(true);
    expect(corrected.budgetMax).toBeNull();
    expect(corrected.budgetPreferenceProvided).toBe(true);
    expect(corrected.colors).toEqual([]);
    expect(corrected.needsClarification).toBe(false);
  });

  it("never recommends a general product until all four fields are resolved", async () => {
    for (const input of [
      "running",
      "running size 42",
      "running size 42 men",
    ]) {
      const result = await executeRecommendationPipeline(input, CATALOGUE_PRODUCTS);
      expect(result.responseKind).toBe("clarification");
      expect(result.recommendedProducts).toEqual([]);
    }
  });

  it("recommends immediately when all four fields are explicit", async () => {
    const result = await executeRecommendationPipeline(
      "running shoes size 42 any gender under $145",
      CATALOGUE_PRODUCTS,
    );
    expect(result.responseKind).toBe("recommendation");
    expect(result.recommendedProducts.length).toBeGreaterThan(0);
  });

  it("answers a named-product comparison without requiring the general profile", async () => {
    const result = await executeRecommendationPipeline(
      "Compare Pace One vs Tempo Grid",
      CATALOGUE_PRODUCTS,
    );
    expect(result.responseKind).toBe("recommendation");
    expect(result.recommendedProducts.map((product) => product.id)).toEqual(
      expect.arrayContaining(["prod_pace_one", "prod_tempo_grid"]),
    );
  });

  it("keeps a named-product information flow limited to that product", async () => {
    const result = await executeRecommendationPipeline("Tell me about Pace One", CATALOGUE_PRODUCTS);
    expect(result.recommendedProducts.map((product) => product.id)).toEqual(["prod_pace_one"]);
  });

  it("retains a named product for a direct information follow-up", () => {
    const previous = extractCustomerConstraints("Tell me about Pace One");
    const followUp = mergeCustomerConstraints(
      extractCustomerConstraints("what about its weight?"),
      previous,
      "what about its weight?",
    );
    expect(followUp.mentionedProductIds).toEqual(["prod_pace_one"]);
    expect(followUp.needsClarification).toBe(false);
  });

  it("answers a named-product material follow-up from verified catalogue facts", async () => {
    const previous = extractCustomerConstraints("Tell me about City Glide");
    const result = await executeRecommendationPipeline(
      "shu el material taba3o?",
      CATALOGUE_PRODUCTS,
      undefined,
      { constraints: previous, previousRecommendationPrice: null },
    );

    expect(result.responseKind).toBe("recommendation");
    expect(result.recommendedProducts.map((product) => product.id)).toEqual(["prod_city_glide"]);
    expect(result.draft.responseText).toContain("Water-Repellent Ballistic Nylon");
    expect(result.draft.responseText).toContain("Wet-Traction Rubber");
  });

  it("does not reuse a prior named product when semantic scope is unavailable", async () => {
    const previous = extractCustomerConstraints("Tell me about City Glide");
    const result = await executeRecommendationPipeline(
      "طيب هلأ بدي شي اتدرّب فيه لنص ماراثون عالاسفلت",
      CATALOGUE_PRODUCTS,
      undefined,
      { constraints: previous, previousRecommendationPrice: null },
    );

    expect(result.responseKind).toBe("clarification");
    expect(result.recommendedProducts).toEqual([]);
    expect(result.draft.responseText).toContain("3am tes2al");
  });

  it.each([
    ["men", "men"],
    ["women", "women"],
  ] as const)("allows only %s or unisex catalogue eligibility", (word, expectedGender) => {
    const constraints = extractCustomerConstraints(`walking size 42 ${word} any budget`);
    const products = filterAndRankCandidates(CATALOGUE_PRODUCTS, constraints);
    expect(products.length).toBeGreaterThan(0);
    expect(products.every((product) => product.genderFit === expectedGender || product.genderFit === "unisex")).toBe(true);
  });

  it("treats no gender preference as resolved without narrowing eligibility", () => {
    const constraints = extractCustomerConstraints("walking size 42 any gender any budget");
    expect(constraints.genderFit).toBeNull();
    expect(constraints.genderPreferenceProvided).toBe(true);
    expect(filterAndRankCandidates(CATALOGUE_PRODUCTS, constraints).length).toBeGreaterThan(0);
  });
});

describe("negation, ambiguity, and safe degradation", () => {
  it("does not turn a negated feature into a requirement", () => {
    const constraints = extractCustomerConstraints("walking size 42 any gender any budget not waterproof");
    expect(constraints.requiredFeatures).not.toContain("waterproof");
    expect(constraints.excludedFeatures).toContain("waterproof");
  });

  it("does not turn a negated flat-sole preference into a requirement", () => {
    const constraints = extractCustomerConstraints("walking size 42 any gender any budget not flat");
    expect(constraints.requiredFeatures).not.toContain("flat_sole");
    expect(constraints.excludedFeatures).toContain("flat_sole");
  });

  it("asks for one clarification when activities conflict", () => {
    const constraints = extractCustomerConstraints("running and gym shoes size 42 men under $140");
    expect(constraints.needsClarification).toBe(true);
    expect(constraints.pendingQuestion).toBe("use_group");
  });

  it("clears a previously resolved activity when it is explicitly negated", () => {
    const previous = extractCustomerConstraints("running size 42 men under $140");
    const corrected = mergeCustomerConstraints(
      extractCustomerConstraints("not running"),
      previous,
      "not running",
    );
    expect(corrected.useGroups).toEqual([]);
    expect(corrected.pendingQuestion).toBe("use_group");
  });

  it.each(["I don't want running", "ما بدي ركض"])(
    "recognizes explicit activity removal: %s",
    (input) => {
      const constraints = extractCustomerConstraints(input);
      expect(constraints.useGroups).toEqual([]);
      expect(constraints.excludedUseGroups).toContain("road_running");
    },
  );

  it("does not interpret clearing colour as clearing gender", () => {
    const constraints = extractCustomerConstraints("ma bihemne el lon");
    expect(constraints.genderPreferenceProvided).toBe(false);
  });

  it("asks for gender when a message contains contradictory collection preferences", () => {
    const constraints = extractCustomerConstraints("walking size 42 men and women under $140");
    expect(constraints.genderPreferenceProvided).toBe(false);
    expect(constraints.genderPreferenceConflicted).toBe(true);
    expect(constraints.pendingQuestion).toBe("gender");
  });

  it("asks for one EU size when multiple sizes are supplied", () => {
    const constraints = extractCustomerConstraints("walking size 42 or 43 any gender under $140");
    expect(constraints.pendingQuestion).toBe("eu_size");
  });

  it("fails safely without Gemini for an indirect unfamiliar activity", async () => {
    const result = await executeRecommendationPipeline(
      "I stand behind a counter all day, size 42, any gender, any budget",
      CATALOGUE_PRODUCTS,
    );
    expect(result.responseKind).toBe("clarification");
    expect(result.recommendedProducts).toEqual([]);
    expect(result.constraints.pendingQuestion).toBe("use_group");
  });

  it("does not treat age or budget as a shoe size", () => {
    const constraints = extractCustomerConstraints("age 42, budget $120, walking, any gender");
    expect(constraints.ageYears).toBe(42);
    expect(constraints.sizes).toEqual([]);
    expect(constraints.budgetMax).toBe(120);
  });
});
