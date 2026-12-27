import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  assistantMetadata: {} as Record<string, unknown>,
}));

vi.mock("../supabase/client", () => ({
  getSupabaseServerClient: () => ({
    from: (table: string) => {
      if (table === "conversations") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: "conversation-1", status: "active" },
                error: null,
              }),
            }),
          }),
        };
      }

      return {
        select: () => ({
          eq: () => ({
            in: () => ({
              order: () => ({ order: () => ({
                limit: async () => ({
                  data: [
                    {
                      role: "assistant",
                      content: "Baddak 3addellak el budget?",
                      raw_constraints: null,
                      metadata: state.assistantMetadata,
                    },
                    {
                      role: "user",
                      content: "mashy size 45 men budget 100",
                      raw_constraints: {
                        useGroups: ["walking"],
                        budgetMax: 100,
                        currency: "USD",
                        sizes: [45],
                        colors: [],
                        genderFit: "men",
                        requiredFeatures: [],
                        excludedFeatures: [],
                        needsClarification: false,
                        clarificationQuestion: null,
                        genderPreferenceProvided: true,
                        budgetPreferenceProvided: true,
                      },
                      metadata: null,
                    },
                  ],
                  error: null,
                }),
              }) }),
            }),
          }),
        }),
      };
    },
  }),
}));

import { loadConversationContext } from "./conversation-context";

describe("loadConversationContext pending action", () => {
  beforeEach(() => {
    state.assistantMetadata = {};
  });

  it("hydrates a validated pending action from assistant metadata", async () => {
    state.assistantMetadata = {
      pendingAction: { type: "set_budget", budgetMax: 135 },
    };

    const context = await loadConversationContext("conversation-1");

    expect(context.pendingAction).toEqual({ type: "set_budget", budgetMax: 135 });
    expect(context.constraints?.budgetMax).toBe(100);
  });

  it("drops malformed or unsupported pending actions", async () => {
    state.assistantMetadata = {
      pendingAction: { type: "set_budget", budgetMax: "135", extra: true },
    };

    const context = await loadConversationContext("conversation-1");

    expect(context.pendingAction).toBeNull();
  });
});
