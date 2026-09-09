import { describe, expect, it, afterEach } from "vitest";
import { POST } from "./route";
import { setCatalogueClientOverrideForTesting } from "@/lib/persistence/catalogue-repository";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, DbProductRow, DbProductImageRow, DbProductVisualAnalysisRow } from "@/lib/supabase/types";

function createRequest(body: unknown): Request {
  return new Request("http://localhost/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const sampleDbProductRow: DbProductRow = {
  id: "00000000-0000-4000-8000-000000000001",
  slug: "pace-one",
  sku: "KG-RUN-01",
  name: "Pace One",
  status: "active",
  use_group: "road_running",
  description: "Engineered for daily distance and tempo pacing.",
  price_amount: 140,
  currency: "USD",
  gender_fit: "unisex",
  available_sizes: [40, 41, 42, 43, 44, 45],
  primary_color: "Navy",
  secondary_colors: ["Electric Blue", "Off-white"],
  upper_material: "Engineered Jacquard Mesh",
  outsole_material: "High-Abrasion Carbon Rubber",
  closure_type: "Lace-up",
  ankle_profile: "low",
  toe_shape: "round",
  weight_grams: 260,
  cushioning_level: "high",
  support_level: "high",
  flexibility_level: "medium",
  grip_level: "high",
  breathable: true,
  water_resistant: false,
  best_for: ["Daily distance training"],
  not_recommended_for: ["Heavy trail mud"],
  visual_style_tags: ["Technical Runner"],
  stock_status: "in_stock",
  created_at: "2026-09-01T10:00:00Z",
  updated_at: "2026-09-06T12:00:00Z",
};

const sampleDbImageRow: DbProductImageRow = {
  id: "00000000-0000-4000-a000-000000000001",
  product_id: "00000000-0000-4000-8000-000000000001",
  storage_path: "products/pace-one.jpg",
  public_url: "https://images.pexels.com/photos/1/pace-one.jpg",
  source_page_url: "https://www.pexels.com/photo/1/",
  photographer: "Jane Doe",
  photographer_profile_url: "https://www.pexels.com/@janedoe",
  source_license: "pexels",
  retrieved_at: "2026-09-01T10:00:00Z",
  alt_text: "Navy low-profile running shoe",
  focal_point_x: 0.5,
  focal_point_y: 0.5,
  is_primary: true,
  created_at: "2026-09-01T10:00:00Z",
  updated_at: "2026-09-06T12:00:00Z",
};

const sampleDbVisualRow: DbProductVisualAnalysisRow = {
  id: "00000000-0000-4000-b000-000000000001",
  product_id: "00000000-0000-4000-8000-000000000001",
  image_id: "00000000-0000-4000-a000-000000000001",
  primary_color: "Navy",
  secondary_colors: ["Electric Blue", "Off-white"],
  silhouette: "low-profile technical runner",
  apparent_materials: ["jacquard mesh", "molded EVA foam"],
  closure_type: "lace-up",
  ankle_profile: "low",
  style_tags: ["technical", "aerodynamic"],
  owner_reviewed: true,
  confidence: 1.0,
  raw_analysis: null,
  created_at: "2026-09-01T10:00:00Z",
  updated_at: "2026-09-06T12:00:00Z",
};

interface MockClientOptions {
  productsResult?: { data: DbProductRow[] | null; error: { message: string } | null };
  imagesResult?: { data: DbProductImageRow[] | null; error: { message: string } | null };
  visualResult?: { data: DbProductVisualAnalysisRow[] | null; error: { message: string } | null };
}

function createMockSupabaseClient(options: MockClientOptions): SupabaseClient<Database> {
  return {
    from: (table: string) => {
      const createQueryBuilder = () => {
        let resultPromise: Promise<unknown>;

        if (table === "products") {
          resultPromise = Promise.resolve(options.productsResult ?? { data: [], error: null });
        } else if (table === "product_images") {
          resultPromise = Promise.resolve(options.imagesResult ?? { data: [], error: null });
        } else if (table === "product_visual_analysis") {
          resultPromise = Promise.resolve(options.visualResult ?? { data: [], error: null });
        } else {
          resultPromise = Promise.resolve({ data: [], error: null });
        }

        const builder: Record<string, unknown> = {
          eq: () => builder,
          order: () => builder,
          then: (resolve: (v: unknown) => unknown, reject: (err: unknown) => unknown) =>
            resultPromise.then(resolve, reject),
          catch: (reject: (err: unknown) => unknown) => resultPromise.catch(reject),
        };

        return builder;
      };

      return {
        select: () => createQueryBuilder(),
      };
    },
  } as unknown as SupabaseClient<Database>;
}

describe("POST /api/chat", () => {
  afterEach(() => {
    setCatalogueClientOverrideForTesting(undefined);
  });

  it("rejects empty and oversized messages", async () => {
    const emptyResponse = await POST(createRequest({ message: "" }));
    const oversizedResponse = await POST(
      createRequest({ message: "x".repeat(801) })
    );

    expect(emptyResponse.status).toBe(400);
    expect(oversizedResponse.status).toBe(400);
  });

  it("rejects non-UUID conversationId", async () => {
    const invalidIdResponse = await POST(
      createRequest({ message: "Baddi running shoe", conversationId: "not-a-uuid" })
    );

    expect(invalidIdResponse.status).toBe(400);
    const body = await invalidIdResponse.json();
    expect(body.success).toBe(false);
    expect(body.error).toContain("UUID");
  });

  it("accepts valid UUID conversationId and reports persistence as disabled when unconfigured", async () => {
    const validUuid = "11111111-2222-4333-8444-555555555555";
    const response = await POST(
      createRequest({ message: "Baddi running shoe size 42", conversationId: validUuid })
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.meta.persistence).toBe("disabled");
    expect(body.meta.persisted).toBe(false);
    expect(body.meta.conversationId).toBe(validUuid);
    expect(body.meta.catalogueSource).toBe("static_fallback");
  });

  it("returns an honest no-match instead of crossing the requested category", async () => {
    const response = await POST(
      createRequest({ message: "running shoes size 42 any gender under $100" })
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.isNoMatch).toBe(true);
    expect(body.data.recommendedProducts).toEqual([]);
    expect(body.data.text).toContain("3anna Tempo Grid");
    expect(body.data.text).toContain("$115");
    expect(body.data.refinements).toEqual(["Budget $115", "Nballish men jdid"]);
    expect(body.data.refinements).not.toContain("Nazzil el budget");
    expect(body.meta.persistence).toBe("disabled");
    expect(body.meta.catalogueSource).toBe("static_fallback");
  });

  it("includes catalogueSource 'supabase' in response metadata when configured Supabase succeeds", async () => {
    const mockClient = createMockSupabaseClient({
      productsResult: { data: [sampleDbProductRow], error: null },
      imagesResult: { data: [sampleDbImageRow], error: null },
      visualResult: { data: [sampleDbVisualRow], error: null },
    });

    setCatalogueClientOverrideForTesting(mockClient);

    const response = await POST(
      createRequest({ message: "Baddi running shoe size 42" })
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.meta.catalogueSource).toBe("supabase");
  });

  it("responds with HTTP 503 and honest error metadata when configured Supabase query fails", async () => {
    const mockClient = createMockSupabaseClient({
      productsResult: { data: null, error: { message: "Database connection refused" } },
    });

    setCatalogueClientOverrideForTesting(mockClient);

    const response = await POST(
      createRequest({ message: "Baddi running shoe size 42" })
    );
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.success).toBe(false);
    expect(body.error).toBe("The live product catalogue is temporarily unavailable.");
    expect(body.error).not.toContain("Database connection refused");
    expect(body.meta.catalogueSource).toBe("supabase");
  });

  it("responds with HTTP 503 when configured Supabase returns empty catalogue data", async () => {
    const mockClient = createMockSupabaseClient({
      productsResult: { data: [], error: null },
    });

    setCatalogueClientOverrideForTesting(mockClient);

    const response = await POST(
      createRequest({ message: "Baddi running shoe size 42" })
    );
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.success).toBe(false);
    expect(body.meta.catalogueSource).toBe("supabase");
    expect(body.error).toContain("empty or incomplete");
  });
});
