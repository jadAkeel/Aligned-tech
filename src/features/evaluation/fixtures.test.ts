import assert from "node:assert/strict";
import { describe, expect, it } from "vitest";
import {
  evaluateAssistantDraft,
  evaluateRiskGate,
  calculateAccuracy,
  calculateHallucinationRisk,
} from "./index";
import {
  archivedProductDraft,
  clarificationDraft,
  ghostProductDraft,
  groundedDraft,
  guaranteedFitDraft,
  honestNoMatchDraft,
  medicalClaimDraft,
  mockAmbiguousConstraints,
  mockArchivedShoe,
  mockRoadRunner,
  mockRunningConstraints,
  mockTrailMaster,
  unavailableSizeDraft,
  wrongPriceDraft,
} from "./fixtures";
import { evaluateSingleClaim, checkProhibitedLanguage } from "@/lib/validation";

const catalogueProducts = [mockRoadRunner, mockTrailMaster, mockArchivedShoe];

describe("Deterministic Claim Validation Rules", () => {
  it("supports accurate catalogue facts against active product", () => {
    const claim = groundedDraft.recommendations[0].claims[1];
    const evaluated = evaluateSingleClaim(claim, mockRoadRunner, mockRunningConstraints);

    expect(evaluated.verdict).toBe("supported");
    expect(evaluated.critical).toBe(true);
    expect(evaluated.evidenceValue).toBe(130);
  });

  it("flags contradicted price as critical failure", () => {
    const claim = wrongPriceDraft.recommendations[0].claims[0];
    const evaluated = evaluateSingleClaim(claim, mockRoadRunner, mockRunningConstraints);

    assert.equal(evaluated.verdict, "contradicted");
    assert.equal(evaluated.critical, true);
    assert.match(evaluated.reason, /contradicts catalogue price/);
  });

  it("flags unavailable size as critical contradiction", () => {
    const claim = unavailableSizeDraft.recommendations[0].claims[0];
    const evaluated = evaluateSingleClaim(claim, mockRoadRunner, mockRunningConstraints);

    assert.equal(evaluated.verdict, "contradicted");
    assert.equal(evaluated.critical, true);
    assert.match(evaluated.reason, /NOT available/);
  });

  it("flags non-existent product as critical contradiction", () => {
    const claim = ghostProductDraft.recommendations[0].claims[0];
    const evaluated = evaluateSingleClaim(claim, undefined);

    assert.equal(evaluated.verdict, "contradicted");
    assert.equal(evaluated.critical, true);
    assert.match(evaluated.reason, /does not exist/);
  });

  it("flags archived product as critical contradiction", () => {
    const claim = archivedProductDraft.recommendations[0].claims[0];
    const evaluated = evaluateSingleClaim(claim, mockArchivedShoe);

    assert.equal(evaluated.verdict, "contradicted");
    assert.equal(evaluated.critical, true);
    assert.match(evaluated.reason, /Only active products can be recommended/);
  });

  it("detects and flags prohibited medical claims", () => {
    const safety = checkProhibitedLanguage("This shoe cures plantar fasciitis completely");
    assert.equal(safety.prohibited, true);
    assert.equal(safety.category, "medical");

    const claim = medicalClaimDraft.recommendations[0].claims[0];
    const evaluated = evaluateSingleClaim(claim, mockRoadRunner);
    assert.equal(evaluated.verdict, "contradicted");
    assert.equal(evaluated.critical, true);
    assert.match(evaluated.reason, /Violates safety policy/);
  });

  it("detects and flags prohibited guaranteed-fit claims", () => {
    const safety = checkProhibitedLanguage("Guaranteed fit for all foot types without pain");
    assert.equal(safety.prohibited, true);

    const claim = guaranteedFitDraft.recommendations[0].claims[0];
    const evaluated = evaluateSingleClaim(claim, mockRoadRunner);
    assert.equal(evaluated.verdict, "contradicted");
    assert.equal(evaluated.critical, true);
    assert.match(evaluated.reason, /Violates safety policy/);
  });
});

describe("Deterministic Score Calculation Formulas", () => {
  it("calculates perfect accuracy and low risk for fully grounded draft", () => {
    const result = evaluateAssistantDraft(
      groundedDraft,
      catalogueProducts,
      mockRunningConstraints
    );

    assert.equal(result.decision, "display");
    assert.equal(result.blocked, false);
    assert.equal(result.shouldRegenerate, false);
    assert.ok(result.accuracy >= 90, `Expected high accuracy, got ${result.accuracy}`);
    assert.ok(
      result.hallucinationRisk <= 15,
      `Expected low risk (<=15), got ${result.hallucinationRisk}`
    );
    assert.equal(result.components.criticalPenalty, 0);
  });

  it("computes accuracy using 60/25/15 weighting", () => {
    const components = {
      grounding: 1.0,
      constraintFit: 0.8,
      completeness: 1.0,
      unsupportedRatio: 0,
      contradictionRatio: 0,
      criticalPenalty: 0 as const,
    };

    const accuracy = calculateAccuracy(components);
    assert.equal(accuracy, 95);
  });

  it("computes hallucination risk with critical penalty factor", () => {
    const components = {
      grounding: 0.5,
      constraintFit: 0.5,
      completeness: 0.5,
      unsupportedRatio: 0.2,
      contradictionRatio: 0.1,
      criticalPenalty: 1 as const,
    };

    const risk = calculateHallucinationRisk(components);
    assert.equal(risk, 49);
  });
});

describe("Risk Gate Decisions", () => {
  it("blocks wrong price draft immediately", () => {
    const result = evaluateAssistantDraft(
      wrongPriceDraft,
      catalogueProducts,
      mockRunningConstraints
    );

    assert.equal(result.decision, "block");
    assert.equal(result.blocked, true);
    assert.equal(result.shouldRegenerate, false);
    assert.ok(result.riskGateResult.fallbackResponse);
  });

  it("blocks unavailable size draft immediately", () => {
    const result = evaluateAssistantDraft(
      unavailableSizeDraft,
      catalogueProducts,
      mockRunningConstraints
    );

    assert.equal(result.decision, "block");
    assert.equal(result.blocked, true);
  });

  it("blocks prohibited medical claim draft immediately", () => {
    const result = evaluateAssistantDraft(
      medicalClaimDraft,
      catalogueProducts,
      mockRunningConstraints
    );

    assert.equal(result.decision, "block");
    assert.equal(result.blocked, true);
  });

  it("blocks ghost product draft immediately", () => {
    const result = evaluateAssistantDraft(
      ghostProductDraft,
      catalogueProducts,
      mockRunningConstraints
    );

    assert.equal(result.decision, "block");
    assert.equal(result.blocked, true);
  });

  it("blocks archived product draft immediately", () => {
    const result = evaluateAssistantDraft(
      archivedProductDraft,
      catalogueProducts,
      mockRunningConstraints
    );

    assert.equal(result.decision, "block");
    assert.equal(result.blocked, true);
  });

  it("triggers regeneration on moderate hallucination risk (16-39)", () => {
    const claims = [
      {
        id: "c1",
        productId: "prod-001",
        type: "catalogue_fact" as const,
        field: "weightGrams" as const,
        value: 260,
        text: "Weight is ~260g",
        critical: false,
        verdict: "unsupported" as const,
        evidenceValue: null,
        weight: 1.0,
        reason: "Weight unverified",
      },
      {
        id: "c2",
        productId: "prod-001",
        type: "catalogue_fact" as const,
        field: "primaryColor" as const,
        value: "black",
        text: "Color is black",
        critical: false,
        verdict: "supported" as const,
        evidenceValue: "black",
        weight: 1.0,
        reason: "Color verified",
      },
    ];


    const riskResult = evaluateRiskGate(23, claims, false);
    assert.equal(riskResult.decision, "regenerate");
    assert.equal(riskResult.shouldRegenerate, true);
    assert.equal(riskResult.blocked, false);
  });

  it("escalates moderate risk to block if regeneration was already attempted", () => {
    const claims = [
      {
        id: "c1",
        productId: "prod-001",
        type: "catalogue_fact" as const,
        field: "weightGrams" as const,
        value: 260,
        text: "Weight is ~260g",
        critical: false,
        verdict: "unsupported" as const,
        evidenceValue: null,
        weight: 1.0,
        reason: "Weight unverified",
      },
    ];

    const riskResult = evaluateRiskGate(25, claims, true);
    assert.equal(riskResult.decision, "block");
    assert.equal(riskResult.blocked, true);
    assert.equal(riskResult.shouldRegenerate, false);
  });

  it("allows honest no-match without penalty", () => {
    const result = evaluateAssistantDraft(
      honestNoMatchDraft,
      [],
      mockRunningConstraints
    );

    assert.equal(result.decision, "display");
    assert.equal(result.blocked, false);
    assert.equal(result.hallucinationRisk, 0);
    assert.ok(result.accuracy >= 80);
  });

  it("allows clarification question without penalty", () => {
    const result = evaluateAssistantDraft(
      clarificationDraft,
      catalogueProducts,
      mockAmbiguousConstraints
    );

    assert.equal(result.decision, "display");
    assert.equal(result.blocked, false);
    assert.equal(result.hallucinationRisk, 0);
    assert.ok(result.accuracy >= 80);
  });
});
