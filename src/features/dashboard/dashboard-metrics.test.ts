import { describe, expect, it } from "vitest";
import { CATALOGUE_PRODUCTS } from "@/features/catalog/components/catalog-data";
import type { DashboardConversation } from "./dashboard-data";
import { calculatePopularShopperIntents } from "./dashboard-metrics";

function conversation(
  id: string,
  productIndexes: number[]
): DashboardConversation {
  return {
    id,
    sessionId: `session-${id}`,
    title: id,
    customerLanguage: "arabizi",
    status: "completed",
    createdAt: "",
    messageCount: 1,
    averageAccuracy: 100,
    averageHallucinationRisk: 0,
    flagCount: 0,
    messages: [{
      id: `message-${id}`,
      sender: "assistant",
      timestamp: "",
      text: "Verified recommendation",
      recommendedProducts: productIndexes.map((index) => CATALOGUE_PRODUCTS[index]),
    }],
  };
}

describe("calculatePopularShopperIntents", () => {
  it("calculates session-level percentages from persisted recommendations", () => {
    const metrics = calculatePopularShopperIntents([
      conversation("one", [0, 1]),
      conversation("two", [0, 6]),
      conversation("three", [3]),
    ]);

    expect(metrics).toEqual([
      expect.objectContaining({ useGroup: "road_running", sessionCount: 2, percentage: 67 }),
      expect.objectContaining({ useGroup: "walking", sessionCount: 1, percentage: 33 }),
      expect.objectContaining({ useGroup: "training_gym", sessionCount: 1, percentage: 33 }),
    ]);
  });

  it("does not double-count multiple recommendations from the same intent in one session", () => {
    const [metric] = calculatePopularShopperIntents([conversation("one", [0, 1])]);

    expect(metric).toMatchObject({ useGroup: "road_running", sessionCount: 1, percentage: 100 });
  });

  it("returns an empty state when no stored recommendation intent exists", () => {
    expect(calculatePopularShopperIntents([conversation("empty", [])])).toEqual([]);
  });
});
