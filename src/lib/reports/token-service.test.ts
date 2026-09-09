import { describe, expect, it } from "vitest";
import {
  createReport,
  generateReportToken,
  getReportByToken,
  submitReportFeedback,
} from "./token-service";
import type { ChatMessageItem } from "@/features/chat/components/chat-data";

describe("Report Token Service", () => {
  it("generates a high-entropy opaque token", () => {
    const token1 = generateReportToken();
    const token2 = generateReportToken();

    expect(token1).toBeTruthy();
    expect(token2).toBeTruthy();
    expect(token1).not.toBe(token2);
    expect(token1.length).toBeGreaterThanOrEqual(32);
  });

  it("creates, stores, and retrieves a scoped report without authentication", async () => {
    const mockMessages: ChatMessageItem[] = [
      {
        id: "msg_1",
        sender: "customer",
        timestamp: "10:00",
        text: "Baddi running shoe size 42 under $140",
      },
      {
        id: "msg_2",
        sender: "assistant",
        timestamp: "10:00",
        text: "Ahla fik! 3andna el Tempo Grid ($130 USD).",
        evaluation: {
          accuracy: 96,
          hallucinationRisk: 2,
          blocked: false,
          shouldRegenerate: false,
          promptVersion: "v1.0",
          evaluatorModel: "gemini-2.5-flash",
          components: {
            grounding: 1,
            constraintFit: 1,
            completeness: 1,
            unsupportedRatio: 0,
            contradictionRatio: 0,
            criticalPenalty: 0,
          },
          claims: [],
        },
      },
    ];

    const report = createReport(mockMessages);
    expect(report.token).toBeTruthy();
    expect(report.averageAccuracy).toBe(96);
    expect(report.averageHallucinationRisk).toBe(2);

    const retrieved = await getReportByToken(report.token);
    expect(retrieved).not.toBeNull();
    expect(retrieved?.conversationId).toBe(report.conversationId);
    expect(retrieved?.customerSummary.activity).toBe("Road Running");
  });

  it("returns null for an unknown or retired demo token", async () => {
    expect(await getReportByToken("demo-run-10k")).toBeNull();
    expect(await getReportByToken("random-nonexistent-token-xyz")).toBeNull();
  });

  it("attaches customer rating and feedback", async () => {
    const report = createReport([
      {
        id: "msg_1",
        sender: "customer",
        timestamp: "10:00",
        text: "Shoe inquiry",
      },
    ]);

    const success = await submitReportFeedback(
      report.token,
      5,
      "Excellent Arabizi and exact specifications!"
    );

    expect(success).toBe(true);
    const updated = await getReportByToken(report.token);
    expect(updated?.feedback?.rating).toBe(5);
    expect(updated?.feedback?.comment).toBe("Excellent Arabizi and exact specifications!");
  });
});
