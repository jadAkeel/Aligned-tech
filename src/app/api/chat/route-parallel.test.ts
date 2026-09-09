import { beforeEach, describe, expect, it, vi } from "vitest";

const hooks = vi.hoisted(() => ({
  events: [] as string[],
  catalogueShouldFail: false,
  contextShouldFail: false,
}));

vi.mock("@/lib/persistence/conversation-context", () => ({
  loadConversationContext: vi.fn(async (conversationId: string) => {
    hooks.events.push("context-start");
    await new Promise((resolve) => setTimeout(resolve, 30));
    if (hooks.contextShouldFail) throw new Error("Conversation unavailable");
    hooks.events.push("context-end");
    return {
      constraints: null,
      previousRecommendationPrice: null,
      previousRecommendationProductIds: [],
      recentMessages: [],
      conversationId,
    };
  }),
}));

vi.mock("@/lib/persistence/catalogue-repository", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/lib/persistence/catalogue-repository")>();
  return {
    ...original,
    loadActiveCatalogue: vi.fn(async () => {
      hooks.events.push("catalogue-start");
      await new Promise((resolve) => setTimeout(resolve, 30));
      hooks.events.push("catalogue-end");
      if (hooks.catalogueShouldFail) {
        return {
          success: false as const,
          source: "supabase" as const,
          error: "The live product catalogue is temporarily unavailable.",
          code: "PRODUCTS_QUERY_ERROR",
        };
      }
      return original.loadActiveCatalogue();
    }),
  };
});

vi.mock("@/lib/persistence/assistant-settings-repository", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/lib/persistence/assistant-settings-repository")>();
  return {
    ...original,
    loadRuntimeAssistantSettings: vi.fn(async () => {
      hooks.events.push("settings-start");
      await new Promise((resolve) => setTimeout(resolve, 30));
      hooks.events.push("settings-end");
      return original.loadRuntimeAssistantSettings();
    }),
  };
});

vi.mock("@/lib/supabase/client", () => ({
  isSupabaseConfigured: () => true,
  getSupabaseServerClient: () => null,
}));

vi.mock("@/lib/reports/report-capability", () => ({
  issueReportCapability: () => "test-capability-token",
  verifyReportCapability: () => true,
}));

import { POST } from "./route";

function createRequest(body: unknown): Request {
  return new Request("http://localhost/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const VALID_UUID = "11111111-2222-4333-8444-555555555555";

describe("POST /api/chat parallel independent reads", () => {
  beforeEach(() => {
    hooks.events = [];
    hooks.catalogueShouldFail = false;
    hooks.contextShouldFail = false;
  });

  it("starts conversation context, catalogue, and settings reads in parallel", async () => {
    const response = await POST(
      createRequest({ message: "Baddi running shoe size 42", conversationId: VALID_UUID }),
    );
    expect(response.status).toBe(200);

    const starts = hooks.events.filter((event) => event.endsWith("-start"));
    expect(starts).toEqual(
      expect.arrayContaining(["context-start", "catalogue-start", "settings-start"]),
    );
    // Parallel start: all three "start" events occur before any "end" event.
    const firstEnd = hooks.events.findIndex((event) => event.endsWith("-end"));
    const lastStart = Math.max(
      hooks.events.indexOf("context-start"),
      hooks.events.indexOf("catalogue-start"),
      hooks.events.indexOf("settings-start"),
    );
    expect(lastStart).toBeLessThan(firstEnd);
  });

  it("preserves conversation-not-found mapping (409) with the same body", async () => {
    hooks.contextShouldFail = true;
    const response = await POST(
      createRequest({ message: "Baddi running shoe size 42", conversationId: VALID_UUID }),
    );
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.success).toBe(false);
    expect(body.error).toBe(
      "Conversation unavailable or already ended. Start a new chat.",
    );
  });

  it("preserves catalogue failure mapping (503) with the same shape", async () => {
    hooks.catalogueShouldFail = true;
    const response = await POST(
      createRequest({ message: "Baddi running shoe size 42" }),
    );
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.success).toBe(false);
    expect(body.meta.catalogueSource).toBe("supabase");
  });

  it("exposes additive route latency telemetry without breaking the contract", async () => {
    const response = await POST(
      createRequest({ message: "Baddi running shoe size 42" }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    // Legacy contract preserved.
    expect(typeof body.meta.latencyMs).toBe("number");
    expect(typeof body.data.text).toBe("string");
    // Additive telemetry.
    expect(typeof body.meta.routeLatencyMs).toBe("number");
    expect(body.meta.routeLatencyMs).toBeGreaterThanOrEqual(body.meta.latencyMs);
    expect(body.meta.stages).toBeDefined();
    for (const value of Object.values(body.meta.stages as Record<string, unknown>)) {
      expect(typeof value).toBe("number");
    }
  });
});
