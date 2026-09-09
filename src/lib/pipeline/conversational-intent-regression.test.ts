import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CATALOGUE_PRODUCTS } from "@/features/catalog/components/catalog-data";
import type { CustomerConstraints, PendingConversationAction } from "@/lib/domain";
import {
  classifyConversationIntent,
  extractCustomerConstraints,
  mergeCustomerConstraints,
} from "./candidate-retriever";
import {
  executeRecommendationPipeline,
  type PipelineExecutionResult,
} from "./recommendation-engine";
import { resolveActivityTerm } from "./activity-term-resolver";

const SNEAKER_CONTEXT = { sneakerContext: true, pendingUseGroup: false };
const PENDING_USE_GROUP = { sneakerContext: false, pendingUseGroup: true };
const NO_CONTEXT = { sneakerContext: false, pendingUseGroup: false };

beforeEach(() => {
  process.env.GEMINI_API_KEY = "";
});
afterEach(() => {
  delete process.env.GEMINI_API_KEY;
});

async function runTranscript(messages: string[]): Promise<PipelineExecutionResult[]> {
  const results: PipelineExecutionResult[] = [];
  let constraints: CustomerConstraints | null = null;
  let previousRecommendationPrice: number | null = null;
  let previousRecommendationProductIds: string[] = [];
  let pendingAction: PendingConversationAction | null = null;

  for (const message of messages) {
    const result = await executeRecommendationPipeline(message, CATALOGUE_PRODUCTS, undefined, {
      constraints,
      previousRecommendationPrice,
      previousRecommendationProductIds,
      pendingAction,
    });
    results.push(result);
    constraints = result.constraints;
    previousRecommendationPrice =
      result.recommendedProducts[0]?.priceAmount ?? previousRecommendationPrice;
    previousRecommendationProductIds = result.recommendedProducts.map((product) => product.id);
    pendingAction = result.pendingAction ?? null;
  }

  return results;
}

describe("centralized activity-term resolver", () => {
  it.each([
    ["trail", "trail_outdoor"],
    ["lal trail", "trail_outdoor"],
    ["lltrail", "trail_outdoor"],
    ["ltrail", "trail_outdoor"],
    ["hiking", "trail_outdoor"],
    ["lal hiking", "trail_outdoor"],
    ["running", "road_running"],
    ["mashy", "walking"],
  ] as const)("resolves exact/prefixed term %s as %s", (input, useGroup) => {
    const resolution = resolveActivityTerm(input, SNEAKER_CONTEXT);
    expect(resolution.useGroup).toBe(useGroup);
    expect(resolution.confidence).toBe("high");
  });

  it.each([
    ["hicking", "trail_outdoor"],
    ["runnign", "road_running"],
    ["hikking", "trail_outdoor"],
    ["traill", "trail_outdoor"],
    ["ranning", "road_running"],
    ["walknig", "walking"],
  ] as const)("resolves bounded one-edit typo %s as %s", (input, useGroup) => {
    const resolution = resolveActivityTerm(input, SNEAKER_CONTEXT);
    expect(resolution.useGroup).toBe(useGroup);
    expect(resolution.kind).not.toBe("none");
  });

  it("treats the real-word transposition trial as medium confidence, never silent", () => {
    const resolution = resolveActivityTerm("trial", PENDING_USE_GROUP);
    expect(resolution.useGroup).toBe("trail_outdoor");
    expect(resolution.confidence).toBe("medium");
  });

  it("leaves trial unresolved without footwear or pending-activity context", () => {
    expect(resolveActivityTerm("trial", NO_CONTEXT).kind).toBe("none");
  });

  it.each([
    "free trial",
    "I am running late",
    "the trial version expires soon",
  ])("does not convert non-footwear phrasing into activity intent: %s", (input) => {
    expect(resolveActivityTerm(input, NO_CONTEXT).kind).toBe("none");
  });

  it("does not resolve cycling biking silently as trail", () => {
    const resolution = resolveActivityTerm("badi shoes lal biking", SNEAKER_CONTEXT);
    // A medium-confidence candidate may be offered for confirmation, but it
    // must never be a high-confidence silent assignment.
    expect(resolution.confidence).not.toBe("high");
  });

  it("keeps negation and conflict detection to the constraint layer", () => {
    expect(extractCustomerConstraints("not running").excludedUseGroups).toContain("road_running");
    const conflicted = extractCustomerConstraints("badi running hiking shoes");
    expect(conflicted.useGroups).toContain("road_running");
    expect(conflicted.useGroups).toContain("trail_outdoor");
    expect(conflicted.needsClarification).toBe(true);
  });
});

describe("reported transcript (deterministic, no provider)", () => {
  it("resolves lltrail and asks for EU size instead of the generic activity question", async () => {
    const [first] = await runTranscript(["badi shoe lltrail"]);

    expect(first.constraints.useGroups).toEqual(["trail_outdoor"]);
    expect(first.constraints.pendingQuestion).toBe("eu_size");
    expect(first.responseKind).toBe("clarification");
    expect(first.providerCalls?.main).toBe(0);
  });

  it("answers a pending activity question with trial via targeted confirmation, not the generic loop", async () => {
    const [, second] = await runTranscript(["badi shoes", "trial"]);

    expect(second.constraints.pendingQuestion).toBe("use_group");
    expect(second.draft.responseText).toMatch(/2asdak/i);
    expect(second.draft.responseText).toMatch(/trail/i);
    expect(second.providerCalls?.main).toBe(0);
  });

  it("resolves hicking and runnign while collecting the profile", async () => {
    const [, hicking] = await runTranscript(["badi shoes", "hicking"]);
    expect(hicking.constraints.useGroups).toEqual(["trail_outdoor"]);
    expect(hicking.constraints.pendingQuestion).toBe("eu_size");

    const [, runnign] = await runTranscript(["badi shoes", "runnign"]);
    expect(runnign.constraints.useGroups).toEqual(["road_running"]);
    expect(runnign.constraints.pendingQuestion).toBe("eu_size");
  });

  it("treats asdi hicking as a correction that replaces walking", async () => {
    const results = await runTranscript(["badi shoes", "mashy", "asdi hicking"]);
    const corrected = results[2];

    expect(results[1].constraints.useGroups).toEqual(["walking"]);
    expect(corrected.constraints.useGroups).toEqual(["trail_outdoor"]);
    expect(corrected.constraints.useGroups).not.toContain("walking");
    expect(corrected.draft.responseText).not.toMatch(/lal mashy/);
  });

  it.each([
    "asdi hicking",
    "asdai trail",
    "actually hicking",
    "asdi runnign",
  ])("never preserves the contradicted activity for correction %s", (correction) => {
    const previous = extractCustomerConstraints("mashy size 42 men");
    expect(previous.useGroups).toEqual(["walking"]);
    const merged = mergeCustomerConstraints(
      extractCustomerConstraints(correction),
      previous,
      correction,
    );

    expect(merged.useGroups).not.toContain("walking");
  });

  it("recovers after an unsupported military detour", async () => {
    const results = await runTranscript([
      "badi shoes",
      "mashy",
      "asdi sebat 3askri",
      "tayb hicking",
    ]);

    expect(results[2].responseKind).toBe("out_of_scope");
    expect(results[3].constraints.useGroups).toEqual(["trail_outdoor"]);
    expect(results[3].constraints.useGroups).not.toContain("walking");
    expect(results[3].draft.responseText).not.toMatch(/lal mashy/);
  });

  it("keeps size, gender, and budget across an activity correction", async () => {
    const results = await runTranscript(["mashy size 42 men budget 120", "asdi hicking"]);
    const corrected = results[1];

    expect(corrected.constraints.useGroups).toEqual(["trail_outdoor"]);
    expect(corrected.constraints.sizes).toEqual([42]);
    expect(corrected.constraints.genderFit).toBe("men");
    expect(corrected.constraints.budgetMax).toBe(120);
  });

  it("still asks for the activity on a bare badi shoes request", async () => {
    const [first] = await runTranscript(["badi shoes"]);

    expect(first.constraints.pendingQuestion).toBe("use_group");
    expect(first.responseKind).toBe("clarification");
  });

  it("does not repeat the identical generic clarification", async () => {
    const results = await runTranscript(["badi shoes", "sneakers please", "shoes"]);

    expect(results[0].constraints.pendingQuestion).toBe("use_group");
    expect(results[1].constraints.pendingQuestion).toBe("use_group");
    expect(results[1].draft.responseText).not.toBe(results[0].draft.responseText);
  });
});

describe("correction and detour guards", () => {
  it("keeps the activity on a numeric budget correction", () => {
    const previous = extractCustomerConstraints("mashy size 42 men budget 100");
    const merged = mergeCustomerConstraints(
      extractCustomerConstraints("asdi 85"),
      previous,
      "asdi 85",
    );

    expect(merged.useGroups).toEqual(["walking"]);
    expect(merged.budgetMax).toBe(85);
  });

  it("clears stale activity on an unresolved explicit correction", () => {
    const previous = extractCustomerConstraints("mashy size 42");
    const merged = mergeCustomerConstraints(
      extractCustomerConstraints("asdi blabla"),
      previous,
      "asdi blabla",
    );

    expect(merged.useGroups).toEqual([]);
    expect(merged.pendingQuestion).toBe("use_group");
  });

  it("preserves the profile through a detour but clears activity on a marked correction", () => {
    const previous = extractCustomerConstraints("mashy size 42");
    const detour = mergeCustomerConstraints(
      extractCustomerConstraints("badi sebat 3askri"),
      previous,
      "badi sebat 3askri",
    );
    // A non-correction detour keeps the search alive (profile survives), while
    // an explicit new request after the detour still overrides it.
    expect(detour.sizes).toEqual([42]);

    const marked = mergeCustomerConstraints(
      extractCustomerConstraints("asdi sebat 3askri"),
      previous,
      "asdi sebat 3askri",
    );
    expect(marked.useGroups).toEqual([]);
    expect(marked.sizes).toEqual([42]);
  });

  it("keeps military footwear unsupported", () => {
    expect(classifyConversationIntent("badi sebat 3askri")).toBe("unsupported_footwear");
    expect(classifyConversationIntent("tayb hicking")).toBe("catalogue");
  });
});
