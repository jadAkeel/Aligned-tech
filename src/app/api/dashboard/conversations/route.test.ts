import { describe, it, expect, beforeEach } from "vitest";
import { GET } from "./route";
import {
  setSupabaseServerClientOverrideForTesting,
  resetSupabaseServerClientForTesting,
} from "@/lib/supabase/client";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

describe("API /api/dashboard/conversations", () => {
  beforeEach(() => {
    resetSupabaseServerClientForTesting();
  });

  it("rejects unauthenticated callers before reading dashboard data", async () => {
    const response = await GET();
    expect(response.status).toBe(401);

    const body = await response.json();
    expect(body.success).toBe(false);
    expect(body.error).toContain("Missing authentication token");
  });

  it("GET returns 200 with isOwner=true when caller has owner credentials", async () => {

    const mockConversations = [
      {
        id: "conv-owner-1",
        session_id: "sess-1",
        title: "Running sneaker search",
        customer_language: "arabizi",
        status: "completed",
        created_at: new Date().toISOString(),
        message_count: 2,
        average_accuracy: 98,
        average_hallucination_risk: 2,
      },
    ];

    const mockMessages = [
      {
        id: "msg-1",
        conversation_id: "conv-owner-1",
        role: "user",
        content: "Baddi shoe lal running",
        latency_ms: 100,
        token_count: 30,
        is_flagged: false,
        created_at: new Date().toISOString(),
      },
      {
        id: "msg-2",
        conversation_id: "conv-owner-1",
        role: "assistant",
        content: "Ahla fik! 3andna shoe mnasib",
        latency_ms: 450,
        token_count: 120,
        is_flagged: false,
        created_at: new Date().toISOString(),
        message_recommendations: [],
        message_evaluations: {
          accuracy: 97,
          hallucination_risk: 3,
          blocked: false,
          should_regenerate: false,
          evaluator_model: "gemini-3.5-flash",
          prompt_version: "v1.0",
          components: {
            grounding: 1,
            constraintFit: 1,
            completeness: 0.8,
            unsupportedRatio: 0,
            contradictionRatio: 0,
            criticalPenalty: 0,
          },
          evaluation_claims: [],
        },
      },
    ];

    const mockClient = {
      from: (table: string) => {
        if (table === "conversations") {
          return {
            select: () => ({
              order: () => ({
                range: async () => ({
                  data: mockConversations,
                  error: null,
                  count: 1,
                }),
              }),
            }),
          };
        }
        if (table === "messages") {
          return {
            select: () => ({
              in: () => ({
                order: () => ({ order: async () => ({
                  data: mockMessages,
                  error: null,
                }) }),
              }),
            }),
          };
        }
        if (table === "products") {
          return {
            select: () => ({
              eq: () => ({
                order: async () => ({
                  data: [],
                  error: null,
                }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            order: async () => ({ data: [], error: null }),
          }),
        };
      },
    } as unknown as SupabaseClient<Database>;

    setSupabaseServerClientOverrideForTesting(mockClient);

    const req = new Request("http://localhost/api/dashboard/conversations?page=1&limit=10", {
      headers: {
        "x-mock-role": "owner",
      },
    });

    const response = await GET(req);
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.success).toBe(true);
    expect(body.isOwner).toBe(true);
    expect(body.source).toBe("supabase");
    expect(body.conversations).toHaveLength(1);
    expect(body.conversations[0].id).toBe("conv-owner-1");
    expect(body.conversations[0].messages[1].evaluation).toMatchObject({
      accuracy: 97,
      hallucinationRisk: 3,
      evaluatorModel: "gemini-3.5-flash",
    });
    expect(body.pagination.limit).toBe(10);
  });

  it("returns lightweight summaries and full-dataset overview metrics without transcript joins", async () => {
    let conversationSelect = "";
    let messageSelect = "";
    const mockClient = {
      from: (table: string) => {
        if (table === "conversations") {
          return {
            select: (columns: string) => {
              conversationSelect = columns;
              return ({
              order: () => ({
                range: async () => ({
                  data: [{
                    id: "conv-summary-1",
                    session_id: "sess-summary-1",
                    title: "Walking sneaker search",
                    customer_language: "arabizi",
                    status: "completed",
                    created_at: new Date().toISOString(),
                    message_count: 4,
                    average_accuracy: 96,
                    average_hallucination_risk: 4,
                  }],
                  error: null,
                  count: 1,
                }),
              }),
            }); },
          };
        }
        if (table === "messages") {
          return {
            select: (columns: string) => {
              messageSelect = columns;
              return {
                in: () => ({
                  eq: () => ({
                    eq: async () => ({
                      data: [{ conversation_id: "conv-summary-1" }],
                      error: null,
                    }),
                  }),
                }),
              };
            },
          };
        }
        return {};
      },
      rpc: async (name: string) => name === "consume_api_rate_limit"
        ? ({ data: [{ allowed: true, remaining: 99, reset_ms: 1_000 }], error: null })
        : ({
            data: {
              conversationCount: 43,
              scoredConversationCount: 41,
              averageAccuracy: 93,
              averageHallucinationRisk: 7,
              flaggedAnswerCount: 3,
              activeProductCount: 12,
            },
            error: null,
          }),
    } as unknown as SupabaseClient<Database>;
    setSupabaseServerClientOverrideForTesting(mockClient);

    const response = await GET(new Request(
      "http://localhost/api/dashboard/conversations?summary=true",
      { headers: { "x-mock-role": "owner" } }
    ));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.conversations[0]).toMatchObject({
      id: "conv-summary-1",
      messageCount: 4,
      averageAccuracy: 96,
      averageHallucinationRisk: 4,
      flagCount: 1,
      status: "flagged",
      messages: [],
    });
    expect(body.overview).toEqual({
      conversationCount: 43,
      scoredConversationCount: 41,
      averageAccuracy: 93,
      averageHallucinationRisk: 7,
      flaggedAnswerCount: 3,
      activeProductCount: 12,
    });
    expect(conversationSelect).not.toContain("*");
    expect(messageSelect).toBe("conversation_id");
  });

  it("calculates full-dataset metrics with scalar queries while the overview RPC is unavailable", async () => {
    const mainConversation = {
      id: "conv-page-1",
      session_id: "session-page-1",
      title: "Current page conversation",
      customer_language: "english",
      status: "completed",
      created_at: new Date().toISOString(),
      message_count: 2,
      average_accuracy: 100,
      average_hallucination_risk: 10,
    };
    const aggregateRows = [
      { id: "conv-page-1", message_count: 2, average_accuracy: 100, average_hallucination_risk: 10 },
      { id: "conv-page-2", message_count: 2, average_accuracy: 80, average_hallucination_risk: 20 },
    ];

    const mockClient = {
      from: (table: string) => {
        if (table === "conversations") {
          return {
            select: (columns: string) => ({
              order: () => ({
                range: async () => columns.includes("session_id")
                  ? ({ data: [mainConversation], error: null, count: 2 })
                  : ({ data: aggregateRows, error: null }),
              }),
            }),
          };
        }
        if (table === "messages") {
          return {
            select: (columns: string) => ({
              in: () => ({
                eq: () => ({
                  eq: async () => columns === "conversation_id"
                    ? ({ data: [], error: null })
                    : ({ data: null, error: null, count: 2 }),
                }),
              }),
            }),
          };
        }
        if (table === "products") {
          return {
            select: () => ({
              eq: async () => ({ data: null, error: null, count: 21 }),
            }),
          };
        }
        return {};
      },
      rpc: async (name: string) => name === "consume_api_rate_limit"
        ? ({ data: [{ allowed: true, remaining: 99, reset_ms: 1_000 }], error: null })
        : ({ data: null, error: { message: "function unavailable" } }),
    } as unknown as SupabaseClient<Database>;
    setSupabaseServerClientOverrideForTesting(mockClient);

    const response = await GET(new Request(
      "http://localhost/api/dashboard/conversations?summary=true",
      { headers: { "x-mock-role": "owner" } }
    ));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.conversations).toHaveLength(1);
    expect(body.overview).toEqual({
      conversationCount: 2,
      scoredConversationCount: 2,
      averageAccuracy: 90,
      averageHallucinationRisk: 15,
      flaggedAnswerCount: 2,
      activeProductCount: 21,
    });
  });

  it("loads transcript details for only the requested conversation", async () => {
    const conversationId = "11111111-1111-4111-8111-111111111111";
    const conversationFilters: Array<[string, string]> = [];
    let requestedConversationIds: string[] = [];
    const conversationBuilder = {
      eq(field: string, value: string) {
        conversationFilters.push([field, value]);
        return this;
      },
      range: async () => ({
        data: [{
          id: conversationId,
          session_id: "session-requested",
          title: "Requested conversation",
          customer_language: "english",
          status: "active",
          created_at: new Date().toISOString(),
          message_count: 1,
          average_accuracy: 91,
          average_hallucination_risk: 9,
        }],
        error: null,
        count: 1,
      }),
    };
    const mockClient = {
      from: (table: string) => {
        if (table === "conversations") {
          return { select: () => ({ order: () => conversationBuilder }) };
        }
        if (table === "messages") {
          return {
            select: () => ({
              in: (_field: string, ids: string[]) => {
                requestedConversationIds = ids;
                return {
                  order: () => ({ order: async () => ({
                    data: [{
                      id: "message-requested",
                      conversation_id: conversationId,
                      role: "user",
                      content: "Need a walking shoe",
                      latency_ms: null,
                      token_count: null,
                      is_flagged: false,
                      created_at: new Date().toISOString(),
                    }],
                    error: null,
                  }) }),
                };
              },
            }),
          };
        }
        if (table === "products") {
          return {
            select: () => ({
              eq: () => ({ order: async () => ({ data: [], error: null }) }),
            }),
          };
        }
        return {};
      },
    } as unknown as SupabaseClient<Database>;
    setSupabaseServerClientOverrideForTesting(mockClient);

    const response = await GET(new Request(
      `http://localhost/api/dashboard/conversations?conversationId=${conversationId}`,
      { headers: { "x-mock-role": "owner" } }
    ));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(conversationFilters).toContainEqual(["id", conversationId]);
    expect(requestedConversationIds).toEqual([conversationId]);
    expect(body.conversations).toHaveLength(1);
    expect(body.conversations[0].messages[0].text).toBe("Need a walking shoe");
  });

  it("rejects unauthenticated direct conversation requests before querying persistence", async () => {
    const conversationId = "22222222-2222-4222-8222-222222222222";
    const filters: Array<[string, string | boolean]> = [];
    const conversationBuilder = {
      eq(field: string, value: string | boolean) {
        filters.push([field, value]);
        return this;
      },
      range: async () => ({ data: [], error: null, count: 0 }),
    };
    const mockClient = {
      from: (table: string) => table === "conversations"
        ? { select: () => ({ order: () => conversationBuilder }) }
        : {},
    } as unknown as SupabaseClient<Database>;
    setSupabaseServerClientOverrideForTesting(mockClient);

    const response = await GET(new Request(
      `http://localhost/api/dashboard/conversations?conversationId=${conversationId}`
    ));
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(filters).toEqual([]);
    expect(body.success).toBe(false);
  });

  it("does not expose even shared session data to unauthenticated callers", async () => {
    const mockConversations = [
      {
        id: "conv-shared-1",
        session_id: "3412a2e9-20ce-49c3-b6a1-cfbc8134cb90",
        title: "Session with contact user@test.com on Street 14",
        customer_language: "arabizi",
        status: "completed",
        created_at: new Date().toISOString(),
        message_count: 1,
        average_accuracy: 95,
        average_hallucination_risk: 5,
        reviewer_visible: true,
      },
    ];

    const mockMessages = [
      {
        id: "msg-shared-1",
        conversation_id: "conv-shared-1",
        role: "user",
        content: "Call me at +961 70 123456 or email user@test.com",
        latency_ms: 120,
        token_count: 40,
        is_flagged: false,
        created_at: new Date().toISOString(),
      },
    ];

    let reviewerFilterApplied = false;

    const mockClient = {
      from: (table: string) => {
        if (table === "conversations") {
          return {
            select: () => ({
              order: () => ({
                eq: (column: string, val: unknown) => {
                  if (column === "reviewer_visible" && val === true) {
                    reviewerFilterApplied = true;
                  }
                  return {
                    range: async () => ({
                      data: mockConversations,
                      error: null,
                      count: 1,
                    }),
                  };
                },
              }),
            }),
          };
        }
        if (table === "messages") {
          return {
            select: () => ({
              in: () => ({
                order: () => ({ order: () => ({
                  range: async () => ({
                    data: mockMessages,
                    error: null,
                  }),
                }) }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({ order: async () => ({ data: [], error: null }) }),
            order: async () => ({ data: [], error: null }),
          }),
        };
      },
    } as unknown as SupabaseClient<Database>;

    setSupabaseServerClientOverrideForTesting(mockClient);

    const response = await GET(new Request("http://localhost/api/dashboard/conversations"));
    expect(response.status).toBe(401);

    const body = await response.json();
    expect(body.success).toBe(false);
    expect(reviewerFilterApplied).toBe(false);
  });
});
