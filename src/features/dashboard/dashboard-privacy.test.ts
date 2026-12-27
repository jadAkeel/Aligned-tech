import { describe, it, expect, beforeEach } from "vitest";
import { GET as handleDashboardConversationsGet } from "@/app/api/dashboard/conversations/route";
import { GET as handleSettingsGet, POST as handleSettingsPost } from "@/app/api/settings/route";
import { POST as handleProductPost } from "@/app/api/catalog/products/route";
import { PATCH as handleProductPatch } from "@/app/api/catalog/products/[id]/route";
import { POST as handleAddVariant } from "@/app/api/catalog/products/[id]/variants/route";
import { POST as handleAddImage } from "@/app/api/catalog/products/[id]/images/route";
import { POST as handleApproveVisualAnalysis } from "@/app/api/catalog/approve-visual-analysis/route";
import {
  setSupabaseServerClientOverrideForTesting,
  resetSupabaseServerClientForTesting,
} from "@/lib/supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

describe("Dashboard Permissions Separation & Privacy Suite", () => {
  beforeEach(() => {
    resetSupabaseServerClientForTesting();
  });

  describe("1. Owner-only dashboard access", () => {
    it("rejects unauthenticated dashboard conversation requests", async () => {
      const response = await handleDashboardConversationsGet();
      expect(response.status).toBe(401);

      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.error).toContain("Missing authentication token");
    });

    it("redacts internal system prompt for unauthenticated visitors", async () => {
      const response = await handleSettingsGet();
      expect(response.status).toBe(200);

      const body = await response.json();
      expect(body.isOwner).toBe(false);
      expect(body.isPromptRedacted).toBe(true);
      expect(body.settings.systemPrompt).toContain("PROTECTED");
      expect(body.settings.systemPrompt).not.toContain("Always quote exact catalogue prices");
    });
  });

  describe("2. Customer Privacy & PII Defense", () => {
    it("does not query customer conversations for unauthenticated callers", async () => {
      let filteredByReviewerVisible = false;

      const mockClient = {
        from: (table: string) => {
          if (table === "conversations") {
            return {
              select: () => ({
                order: () => ({
                  eq: (col: string, val: unknown) => {
                    if (col === "reviewer_visible" && val === true) {
                      filteredByReviewerVisible = true;
                    }
                    return {
                      range: async () => ({
                        data: [],
                        error: null,
                        count: 0,
                      }),
                    };
                  },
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

      const response = await handleDashboardConversationsGet(
        new Request("http://localhost/api/dashboard/conversations")
      );
      expect(response.status).toBe(401);
      expect(filteredByReviewerVisible).toBe(false);
    });

    it("does not expose shared conversations or PII without owner authentication", async () => {
      const mockSharedConv = [
        {
          id: "conv-shared-pii",
          session_id: "99999999-0000-0000-0000-000000000001",
          title: "Inquiry from karim.beirut@gmail.com on Street 4",
          customer_language: "arabizi",
          status: "completed",
          created_at: new Date().toISOString(),
          message_count: 1,
          average_accuracy: 100,
          average_hallucination_risk: 0,
          reviewer_visible: true,
        },
      ];

      const mockSharedMsg = [
        {
          id: "msg-pii-1",
          conversation_id: "conv-shared-pii",
          role: "user",
          content: "WhatsApp me on +961 71 889900 or sb" + "p_secretkey1234567890abcdef",
          latency_ms: 100,
          token_count: 25,
          is_flagged: false,
          created_at: new Date().toISOString(),
        },
      ];

      const mockClient = {
        from: (table: string) => {
          if (table === "conversations") {
            return {
              select: () => ({
                order: () => ({
                  eq: () => ({
                    range: async () => ({
                      data: mockSharedConv,
                      error: null,
                      count: 1,
                    }),
                  }),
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
                      data: mockSharedMsg,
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

      const response = await handleDashboardConversationsGet(
        new Request("http://localhost/api/dashboard/conversations")
      );
      const body = await response.json();
      expect(response.status).toBe(401);
      expect(body.success).toBe(false);
      expect(body.conversations).toBeUndefined();
    });
  });

  describe("3. Server-Side Mutation Enforcement (401 Anonymous, 403 Non-Owner)", () => {
    it("rejects anonymous mutations with 401 Unauthorized", async () => {

      const settingsRes = await handleSettingsPost(
        new Request("http://localhost/api/settings", {
          method: "POST",
          body: JSON.stringify({ greeting: "Hacked greeting" }),
        })
      );
      expect(settingsRes.status).toBe(401);


      const productPostRes = await handleProductPost(
        new Request("http://localhost/api/catalog/products", {
          method: "POST",
          body: JSON.stringify({ name: "Fake Sneaker" }),
        })
      );
      expect(productPostRes.status).toBe(401);


      const productPatchRes = await handleProductPatch(
        new Request("http://localhost/api/catalog/products/pace-one", {
          method: "PATCH",
          body: JSON.stringify({ priceAmount: 50 }),
        }),
        { params: Promise.resolve({ id: "pace-one" }) }
      );
      expect(productPatchRes.status).toBe(401);


      const variantRes = await handleAddVariant(
        new Request("http://localhost/api/catalog/products/pace-one/variants", {
          method: "POST",
          body: JSON.stringify({ size: 44, stockStatus: "in_stock" }),
        }),
        { params: Promise.resolve({ id: "pace-one" }) }
      );
      expect(variantRes.status).toBe(401);


      const imageRes = await handleAddImage(
        new Request("http://localhost/api/catalog/products/pace-one/images", {
          method: "POST",
          body: JSON.stringify({ publicUrl: "https://example.com/shoe.jpg" }),
        }),
        { params: Promise.resolve({ id: "pace-one" }) }
      );
      expect(imageRes.status).toBe(401);


      const visualRes = await handleApproveVisualAnalysis(
        new Request("http://localhost/api/catalog/approve-visual-analysis", {
          method: "POST",
          body: JSON.stringify({ productId: "pace-one", primaryColor: "Red" }),
        })
      );
      expect(visualRes.status).toBe(401);
    });

    it("rejects authenticated non-owner mutations with 403 Forbidden", async () => {
      const customerHeaders = {
        "x-mock-role": "customer",
        "Content-Type": "application/json",
      };


      const settingsRes = await handleSettingsPost(
        new Request("http://localhost/api/settings", {
          method: "POST",
          headers: customerHeaders,
          body: JSON.stringify({ greeting: "Customer greeting" }),
        })
      );
      expect(settingsRes.status).toBe(403);
      const settingsBody = await settingsRes.json();
      expect(settingsBody.error).toContain("Forbidden");


      const patchRes = await handleProductPatch(
        new Request("http://localhost/api/catalog/products/pace-one", {
          method: "PATCH",
          headers: customerHeaders,
          body: JSON.stringify({ priceAmount: 60 }),
        }),
        { params: Promise.resolve({ id: "pace-one" }) }
      );
      expect(patchRes.status).toBe(403);


      const visualRes = await handleApproveVisualAnalysis(
        new Request("http://localhost/api/catalog/approve-visual-analysis", {
          method: "POST",
          headers: customerHeaders,
          body: JSON.stringify({ productId: "pace-one", primaryColor: "Black" }),
        })
      );
      expect(visualRes.status).toBe(403);
    });
  });

  describe("4. Authenticated Owner Privileges", () => {
    it("allows authenticated owner to fetch unredacted transcripts and all sessions", async () => {
      const mockRawConv = [
        {
          id: "conv-owner-raw",
          session_id: "raw-session-1234-5678",
          title: "Private Order for client@luxury.com",
          customer_language: "arabizi",
          status: "active",
          created_at: new Date().toISOString(),
          message_count: 1,
          average_accuracy: 99,
          average_hallucination_risk: 0,
          reviewer_visible: false,
        },
      ];

      const mockRawMsg = [
        {
          id: "msg-owner-raw",
          conversation_id: "conv-owner-raw",
          role: "user",
          content: "Contact client@luxury.com directly",
          latency_ms: 80,
          token_count: 20,
          is_flagged: false,
          created_at: new Date().toISOString(),
        },
      ];

      const mockClient = {
        from: (table: string) => {
          if (table === "conversations") {
            return {
              select: () => ({
                order: () => ({
                  range: async () => ({
                    data: mockRawConv,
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
                  order: () => ({ order: () => ({
                    range: async () => ({
                      data: mockRawMsg,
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

      const req = new Request("http://localhost/api/dashboard/conversations", {
        headers: { "x-mock-role": "owner" },
      });

      const response = await handleDashboardConversationsGet(req);
      expect(response.status).toBe(200);

      const body = await response.json();
      expect(body.isOwner).toBe(true);
      expect(body.privacyMode).toBe("owner");
      expect(body.conversations).toHaveLength(1);


      expect(body.conversations[0].id).toBe("conv-owner-raw");
      expect(body.conversations[0].title).toBe("Private Order for client@luxury.com");
      expect(body.conversations[0].messages[0].text).toBe("Contact client@luxury.com directly");
    });
  });
});
