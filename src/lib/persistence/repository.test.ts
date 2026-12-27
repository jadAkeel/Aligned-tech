import { describe, expect, it } from "vitest";
import {
  createReportForConversation,
  getReportByToken,
  persistChatTurn,
  submitReportFeedback,
} from "./repository";
import {
  getProductUuid,
  resolveProductUuid,
  CATALOGUE_SLUGS,
} from "./product-mapper";
import { generateReportToken, hashToken } from "../reports/token-service";
import type { PipelineExecutionResult } from "@/lib/pipeline/recommendation-engine";
import { CATALOGUE_PRODUCTS } from "@/features/catalog/components/catalog-data";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Database,
  DbProductImageRow,
  DbProductRow,
  DbProductVisualAnalysisRow,
} from "@/lib/supabase/types";

type TestRow = Record<string, unknown>;
type TestTables = Record<string, TestRow[]>;

function createMockPipelineResult(): PipelineExecutionResult {
  const primary = CATALOGUE_PRODUCTS[0];
  return {
    responseKind: "recommendation",
    draft: {
      responseText: "Ahla fik! 3andna el Pace One ($140 USD).",
      recommendations: [
        {
          productId: primary.id,
          reason: "Great cushion and support",
          matchedConstraints: ["Size 42", "Road running"],
          tradeoffs: ["Chassis 260g"],
          claims: [],
        },
      ],
      noMatch: false,
      clarificationQuestion: null,
    },
    evaluation: {
      accuracy: 97,
      hallucinationRisk: 1,
      blocked: false,
      shouldRegenerate: false,
      decision: "display",
      riskGateResult: {
        decision: "display",
        blocked: false,
        shouldRegenerate: false,
        reasons: ["Test fixture is within the safe threshold"],
      },
      safetyVerdict: {
        status: "safe",
        isSafe: true,
        reasonCodes: [],
        reasons: [],
      },
      evaluatorModel: "gemini-2.5-flash",
      promptVersion: "v1.0",
      components: {
        grounding: 1,
        constraintFit: 1,
        completeness: 1,
        unsupportedRatio: 0,
        contradictionRatio: 0,
        criticalPenalty: 0,
      },
      claims: [
        {
          id: "claim_1",
          productId: primary.id,
          type: "catalogue_fact",
          field: "priceAmount",
          value: 140,
          text: "Price: $140 USD",
          critical: false,
          verdict: "supported",
          evidenceValue: 140,
          weight: 1.0,
          reason: "Matches catalogue price",
        },
      ],
    },
    recommendedProducts: [primary],
    constraints: {
      useGroups: ["road_running"],
      budgetMax: 150,
      currency: "USD",
      sizes: [42],
      colors: [],
      genderFit: null,
      requiredFeatures: [],
      excludedFeatures: [],
      needsClarification: false,
      clarificationQuestion: null,
    },
    candidates: [primary],
    latencyMs: 120,
    tokenCount: 45,
    isFallback: false,
  };
}

describe("Persistence Repository Layer", () => {
  describe("No-Supabase Fallback Behavior", () => {
    it("reports persistence as disabled when client is unconfigured", async () => {
      const mockResult = createMockPipelineResult();
      const result = await persistChatTurn(
        {
          conversationId: "12345678-1234-4234-8234-123456789012",
          userMessage: "Baddi shoe lal running",
          constraints: mockResult.constraints,
          result: mockResult,
        },
        null
      );

      expect(result.success).toBe(true);
      expect(result.persistence).toBe("disabled");
      expect(result.persisted).toBe(false);
      expect(result.conversationId).toBe("12345678-1234-4234-8234-123456789012");
    });

    it("reports report generation as disabled when Supabase is unconfigured", async () => {
      const result = await createReportForConversation(
        "12345678-1234-4234-8234-123456789012",
        null
      );

      expect(result.success).toBe(false);
      expect(result.persistence).toBe("disabled");
      expect(result.error).toContain("persistence is disabled");
    });

    it("returns null for unknown tokens when unconfigured", async () => {
      const report = await getReportByToken("custom-nonexistent-token", null);
      expect(report).toBeNull();
    });

    it("does not expose a retired demo token when unconfigured", async () => {
      expect(await getReportByToken("demo-run-10k", null)).toBeNull();
    });
  });

  describe("Product ID & UUID Mapping", () => {
    it("maps all 21 catalogue slugs deterministically", () => {
      expect(CATALOGUE_SLUGS.length).toBe(21);

      for (const slug of CATALOGUE_SLUGS) {
        const uuid = getProductUuid(slug);
        expect(uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
        expect(resolveProductUuid(slug)).toBe(uuid);
        expect(resolveProductUuid(`prod_${slug.replace(/-/g, "_")}`)).toBe(uuid);
      }
    });

    it("returns null for unknown, hallucinated, or malformed product IDs", () => {
      expect(resolveProductUuid("prod-ghost-999")).toBeNull();
      expect(resolveProductUuid("nonexistent_shoe")).toBeNull();
      expect(resolveProductUuid(null)).toBeNull();
      expect(resolveProductUuid("")).toBeNull();
    });
  });

  describe("Token Hashing & Cryptographic Isolation", () => {
    it("generates 256-bit high-entropy tokens and computes valid SHA-256 hashes", () => {
      const token1 = generateReportToken();
      const token2 = generateReportToken();

      expect(token1).toHaveLength(64);
      expect(token2).toHaveLength(64);
      expect(token1).not.toBe(token2);

      const hash1 = hashToken(token1);
      const hash2 = hashToken(token2);

      expect(hash1).toHaveLength(64);
      expect(hash2).toHaveLength(64);
      expect(hash1).not.toBe(token1);
      expect(hash1).not.toBe(hash2);
    });
  });

  describe("Input Validation & Mock Persistence", () => {
    it("validates feedback rating constraints", async () => {
      const invalidLow = await submitReportFeedback({ token: "tok", rating: 0 }, null);
      const invalidHigh = await submitReportFeedback({ token: "tok", rating: 6 }, null);
      const invalidDecimal = await submitReportFeedback({ token: "tok", rating: 4.5 }, null);

      expect(invalidLow.success).toBe(false);
      expect(invalidHigh.success).toBe(false);
      expect(invalidDecimal.success).toBe(false);
    });

    it("persists a turn using mock Supabase client and aggregates telemetry", async () => {
      const tables: TestTables = {
        conversations: [],
        messages: [],
        message_recommendations: [],
        message_evaluations: [],
        evaluation_claims: [],
        report_links: [],
        feedback: [],
      };

      const mockClient = {
        from: (table: string) => ({
          select: () => ({
            eq: (_column: string, val: unknown) => ({
              eq: () => ({
                maybeSingle: async () => ({ data: tables[table]?.find((r) => r.id === val) || null, error: null }),
                single: async () => ({ data: tables[table]?.find((r) => r.id === val) || null, error: null }),
              }),
              maybeSingle: async () => ({ data: tables[table]?.find((r) => r.id === val || r.token_hash === val) || null, error: null }),
              single: async () => ({ data: tables[table]?.find((r) => r.id === val) || null, error: null }),
              order: () => ({
                maybeSingle: async () => ({ data: tables[table]?.find((r) => r.conversation_id === val) || null, error: null }),
                ascending: () => ({ data: tables[table]?.filter((r) => r.conversation_id === val) || [], error: null }),
              }),
              data: tables[table]?.filter((r) => r.conversation_id === val || r.id === val) || [],
              count: tables[table]?.filter((r) => r.conversation_id === val).length || 0,
            }),
          }),
          insert: async (rows: unknown) => {
            const arr = (Array.isArray(rows) ? rows : [rows]) as TestRow[];
            tables[table].push(...arr);
            return { error: null };
          },
          update: (data: unknown) => ({
            eq: (_column: string, val: unknown) => {
              const item = tables[table].find((r) => r.id === val);
              if (item && data && typeof data === "object") Object.assign(item, data);
              return Promise.resolve({ error: null });
            },
          }),
        }),
      } as unknown as SupabaseClient<Database>;

      const mockResult = createMockPipelineResult();
      mockResult.pendingAction = { type: "set_budget", budgetMax: 155 };
      const turnResult = await persistChatTurn(
        {
          userMessage: "Baddi running shoe size 42",
          constraints: mockResult.constraints,
          result: mockResult,
        },
        mockClient
      );

      expect(turnResult.success).toBe(true);
      expect(turnResult.persisted).toBe(true);
      expect(turnResult.persistence).toBe("enabled");
      expect(turnResult.conversationId).toBeTruthy();

      expect(tables.conversations.length).toBe(1);
      expect(tables.messages.length).toBe(2);
      expect(tables.message_recommendations.length).toBe(1);
      expect(tables.message_evaluations.length).toBe(1);
      expect(tables.evaluation_claims.length).toBe(1);
      expect(tables.messages[1].metadata).toMatchObject({
        pendingAction: { type: "set_budget", budgetMax: 155 },
      });
    });

    it("enforces revocation and expiry on token report retrieval", async () => {
      const convId = "conv-active-123";
      const validHash = hashToken("active-token-xyz");
      const revokedHash = hashToken("revoked-token-xyz");
      const expiredHash = hashToken("expired-token-xyz");

      const mockDb: TestTables = {
        conversations: [{ id: convId, session_id: "sess_123", customer_language: "arabizi", message_count: 2, average_accuracy: 95, average_hallucination_risk: 0 }],
        report_links: [
          { id: "link-1", conversation_id: convId, token_hash: validHash, is_revoked: false, expires_at: new Date(Date.now() + 100000).toISOString(), created_at: new Date().toISOString() },
          { id: "link-2", conversation_id: convId, token_hash: revokedHash, is_revoked: true, expires_at: null, created_at: new Date().toISOString() },
          { id: "link-3", conversation_id: convId, token_hash: expiredHash, is_revoked: false, expires_at: new Date(Date.now() - 100000).toISOString(), created_at: new Date().toISOString() },
        ],
        messages: [],
        feedback: [],
      };

      const mockClient = {
        from: (table: string) => ({
          select: () => ({
            eq: (_column: string, val: unknown) => ({
              maybeSingle: async () => ({ data: mockDb[table]?.find((r) => r.token_hash === val || r.id === val) || null, error: null }),
              single: async () => ({ data: mockDb[table]?.find((r) => r.id === val) || null, error: null }),
              order: () => ({
                order: () => ({ data: [] }),
                limit: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
              }),
            }),
          }),
          update: () => ({
            eq: () => Promise.resolve({ error: null }),
          }),
        }),
      } as unknown as SupabaseClient<Database>;


      const revokedReport = await getReportByToken("revoked-token-xyz", mockClient);
      expect(revokedReport).toBeNull();


      const expiredReport = await getReportByToken("expired-token-xyz", mockClient);
      expect(expiredReport).toBeNull();


      const validReport = await getReportByToken("active-token-xyz", mockClient);
      expect(validReport).not.toBeNull();
      expect(validReport?.conversationId).toBe(convId);
    });

    it("hydrates persisted report recommendations from Supabase instead of static catalogue data", async () => {
      const staticProduct = CATALOGUE_PRODUCTS[0];
      const productId = resolveProductUuid(staticProduct.slug)!;
      const token = "database-backed-report-token";
      const conversationId = "11111111-2222-4333-8444-555555555555";
      const now = new Date().toISOString();

      const productRow: DbProductRow = {
        id: productId,
        slug: staticProduct.slug,
        sku: staticProduct.sku,
        name: `${staticProduct.name} Live`,
        status: "active",
        use_group: staticProduct.useGroup,
        description: staticProduct.description,
        price_amount: staticProduct.priceAmount,
        currency: "USD",
        gender_fit: staticProduct.genderFit,
        available_sizes: staticProduct.availableSizes,
        primary_color: staticProduct.primaryColor,
        secondary_colors: staticProduct.secondaryColors,
        upper_material: staticProduct.upperMaterial,
        outsole_material: staticProduct.outsoleMaterial,
        closure_type: staticProduct.closureType,
        ankle_profile: staticProduct.ankleProfile,
        toe_shape: staticProduct.toeShape,
        weight_grams: staticProduct.weightGrams,
        cushioning_level: staticProduct.cushioningLevel,
        support_level: staticProduct.supportLevel,
        flexibility_level: staticProduct.flexibilityLevel,
        grip_level: staticProduct.gripLevel,
        breathable: staticProduct.breathable,
        water_resistant: staticProduct.waterResistant,
        best_for: staticProduct.bestFor,
        not_recommended_for: staticProduct.notRecommendedFor,
        visual_style_tags: staticProduct.visualStyleTags,
        stock_status: staticProduct.stockStatus,
        created_at: now,
        updated_at: now,
      };

      const sourceImage = staticProduct.images[0];
      const imageRow: DbProductImageRow = {
        id: "22222222-3333-4444-8555-666666666666",
        product_id: productId,
        storage_path: sourceImage.storagePath,
        public_url: sourceImage.publicUrl,
        source_page_url: sourceImage.sourcePageUrl,
        photographer: sourceImage.photographer,
        photographer_profile_url: sourceImage.photographerProfileUrl,
        source_license: sourceImage.sourceLicense,
        retrieved_at: sourceImage.retrievedAt,
        alt_text: sourceImage.altText,
        focal_point_x: sourceImage.focalPointX,
        focal_point_y: sourceImage.focalPointY,
        is_primary: true,
        created_at: now,
        updated_at: now,
      };

      const visual = staticProduct.approvedVisualAttributes!;
      const visualRow: DbProductVisualAnalysisRow = {
        id: "33333333-4444-4555-8666-777777777777",
        product_id: productId,
        image_id: imageRow.id,
        primary_color: visual.primaryColor,
        secondary_colors: visual.secondaryColors,
        silhouette: visual.silhouette,
        apparent_materials: visual.apparentMaterials,
        closure_type: visual.closureType,
        ankle_profile: visual.ankleProfile,
        style_tags: visual.styleTags,
        owner_reviewed: true,
        confidence: 1,
        raw_analysis: null,
        created_at: now,
        updated_at: now,
      };

      const rows: TestTables = {
        report_links: [{
          id: "report-link-1",
          conversation_id: conversationId,
          token_hash: hashToken(token),
          is_revoked: false,
          expires_at: new Date(Date.now() + 60_000).toISOString(),
          created_at: now,
        }],
        conversations: [{
          id: conversationId,
          session_id: "session-live-catalogue",
          customer_language: "arabizi",
          title: "Running recommendation",
          average_accuracy: 98,
          average_hallucination_risk: 1,
        }],
        messages: [{
          id: "message-1",
          conversation_id: conversationId,
          role: "assistant",
          content: "Database-backed recommendation",
          latency_ms: 100,
          token_count: 20,
          created_at: now,
          message_recommendations: [{
            product_id: productId,
            reason: "Database evidence",
            matched_constraints: ["road running"],
            tradeoffs: [],
            rank_order: 1,
          }],
          message_evaluations: null,
        }],
        products: [productRow],
        product_images: [imageRow],
        product_visual_analysis: [visualRow],
        feedback: [
          { conversation_id: conversationId, rating: 4, comment: "Latest", created_at: now },
          { conversation_id: conversationId, rating: 2, comment: "Earlier", created_at: now },
        ],
      };

      const orders: Array<[string, string, boolean]> = [];
      const mockClient = {
        from: (table: string) => ({
          select: () => {
            const filters = new Map<string, unknown>();
            let maxRows = Infinity;
            const builder = {
              eq(column: string, value: unknown) {
                filters.set(column, value);
                return builder;
              },
              order(column: string, options: { ascending: boolean }) {
                orders.push([table, column, options.ascending]);
                return builder;
              },
              limit(count: number) {
                maxRows = count;
                return builder;
              },
              async maybeSingle() {
                const matches = (rows[table] || []).filter((row) =>
                  [...filters].every(([column, value]) => row[column] === value)
                ).slice(0, maxRows);
                // PostgREST rejects maybeSingle() when several rows match.
                return matches.length > 1
                  ? { data: null, error: { code: "PGRST116" } }
                  : { data: matches[0] || null, error: null };
              },
              async single() {
                const data = (rows[table] || []).find((row) =>
                  [...filters].every(([column, value]) => row[column] === value)
                ) || null;
                return { data, error: data ? null : { message: "not found" } };
              },
              then(resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) {
                const data = (rows[table] || []).filter((row) =>
                  [...filters].every(([column, value]) => row[column] === value)
                );
                return Promise.resolve({ data, error: null }).then(resolve, reject);
              },
            };
            return builder;
          },
          update: () => ({
            eq: async () => ({ error: null }),
          }),
        }),
      } as unknown as SupabaseClient<Database>;

      const report = await getReportByToken(token, mockClient);

      expect(report).not.toBeNull();
      expect(report?.messages[0].recommendedProducts?.[0].name).toBe(`${staticProduct.name} Live`);
      expect(report?.feedback).toMatchObject({ rating: 4, comment: "Latest" });
      expect(orders.filter(([table]) => table === "messages")).toEqual([
        ["messages", "created_at", true],
        ["messages", "role", false],
      ]);
      expect(report?.messages[0].recommendedProducts?.[0].name).not.toBe(staticProduct.name);
    });
  });
});
