import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, DbProductRow, DbProductImageRow, DbProductVisualAnalysisRow } from "@/lib/supabase/types";
import {
  loadActiveCatalogue,
  setCatalogueClientOverrideForTesting,
} from "./catalogue-repository";
import {
  mapDbProductToProduct,
  mapDbImageToProductImage,
  mapDbVisualAnalysisToDomain,
} from "./product-mapper";
import { CATALOGUE_PRODUCTS } from "@/features/catalog/components/catalog-data";

interface MockClientOptions {
  productsResult?: { data: DbProductRow[] | null; error: { message: string } | null };
  imagesResult?: { data: DbProductImageRow[] | null; error: { message: string } | null };
  visualResult?: { data: DbProductVisualAnalysisRow[] | null; error: { message: string } | null };
  throwOnTable?: string;
}

function createMockSupabaseClient(options: MockClientOptions): SupabaseClient<Database> {
  return {
    from: (table: string) => {
      if (options.throwOnTable === table) {
        throw new Error(`Connection timeout querying table ${table}`);
      }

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
  best_for: ["Daily distance training", "10k to marathon prep"],
  not_recommended_for: ["Heavy trail mud", "Weightlifting"],
  visual_style_tags: ["Technical Runner", "Streamlined"],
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
  style_tags: ["technical", "aerodynamic", "performance"],
  owner_reviewed: true,
  confidence: 1.0,
  raw_analysis: null,
  created_at: "2026-09-01T10:00:00Z",
  updated_at: "2026-09-06T12:00:00Z",
};

describe("Catalogue Repository & Mapping Layer", () => {
  describe("Static Fallback when Supabase is Unconfigured", () => {
    it("returns static CATALOGUE_PRODUCTS with source 'static_fallback' when client is null", async () => {
      const result = await loadActiveCatalogue(null);

      expect(result.success).toBe(true);
      if (!result.success) return;

      expect(result.source).toBe("static_fallback");
      expect(result.products).toHaveLength(21);
      expect(result.products).toEqual(CATALOGUE_PRODUCTS);
      expect(result.products[0].name).toBe("Pace One");
    });

    it("respects global testing override when set to null", async () => {
      setCatalogueClientOverrideForTesting(null);
      const result = await loadActiveCatalogue();
      setCatalogueClientOverrideForTesting(undefined);

      expect(result.success).toBe(true);
      if (!result.success) return;

      expect(result.source).toBe("static_fallback");
      expect(result.products).toHaveLength(21);
    });
  });

  describe("Database-to-Domain Mapping", () => {
    it("maps snake_case product columns to domain Product camelCase properties", () => {
      const product = mapDbProductToProduct(
        sampleDbProductRow,
        [sampleDbImageRow],
        sampleDbVisualRow
      );

      expect(product.id).toBe("00000000-0000-4000-8000-000000000001");
      expect(product.slug).toBe("pace-one");
      expect(product.sku).toBe("KG-RUN-01");
      expect(product.name).toBe("Pace One");
      expect(product.status).toBe("active");
      expect(product.useGroup).toBe("road_running");
      expect(product.priceAmount).toBe(140);
      expect(product.currency).toBe("USD");
      expect(product.genderFit).toBe("unisex");
      expect(product.availableSizes).toEqual([40, 41, 42, 43, 44, 45]);
      expect(product.primaryColor).toBe("Navy");
      expect(product.secondaryColors).toEqual(["Electric Blue", "Off-white"]);
      expect(product.upperMaterial).toBe("Engineered Jacquard Mesh");
      expect(product.outsoleMaterial).toBe("High-Abrasion Carbon Rubber");
      expect(product.closureType).toBe("Lace-up");
      expect(product.ankleProfile).toBe("low");
      expect(product.toeShape).toBe("round");
      expect(product.weightGrams).toBe(260);
      expect(product.cushioningLevel).toBe("high");
      expect(product.supportLevel).toBe("high");
      expect(product.flexibilityLevel).toBe("medium");
      expect(product.gripLevel).toBe("high");
      expect(product.breathable).toBe(true);
      expect(product.waterResistant).toBe(false);
      expect(product.stockStatus).toBe("in_stock");
    });

    it("maps snake_case image row into ProductImage with primary image filtering", () => {
      const domainImage = mapDbImageToProductImage(sampleDbImageRow);

      expect(domainImage.id).toBe(sampleDbImageRow.id);
      expect(domainImage.productId).toBe(sampleDbImageRow.product_id);
      expect(domainImage.storagePath).toBe("products/pace-one.jpg");
      expect(domainImage.publicUrl).toBe("https://images.pexels.com/photos/1/pace-one.jpg");
      expect(domainImage.photographer).toBe("Jane Doe");
      expect(domainImage.sourceLicense).toBe("pexels");
      expect(domainImage.isPrimary).toBe(true);
      expect(domainImage.focalPointX).toBe(0.5);
      expect(domainImage.focalPointY).toBe(0.5);
    });

    it("maps snake_case visual analysis row into ApprovedVisualAttributes", () => {
      const visual = mapDbVisualAnalysisToDomain(sampleDbVisualRow);

      expect(visual.primaryColor).toBe("Navy");
      expect(visual.secondaryColors).toEqual(["Electric Blue", "Off-white"]);
      expect(visual.silhouette).toBe("low-profile technical runner");
      expect(visual.apparentMaterials).toEqual(["jacquard mesh", "molded EVA foam"]);
      expect(visual.closureType).toBe("lace-up");
      expect(visual.ankleProfile).toBe("low");
      expect(visual.styleTags).toEqual(["technical", "aerodynamic", "performance"]);
      expect(visual.ownerReviewed).toBe(true);
    });

    it("coerces numeric string representations safely from Postgres driver", () => {
      const coercedRow = {
        ...sampleDbProductRow,
        price_amount: "140" as unknown as number,
        weight_grams: "260" as unknown as number,
        available_sizes: ["40", "41", "42"] as unknown as number[],
      };

      const product = mapDbProductToProduct(coercedRow);
      expect(product.priceAmount).toBe(140);
      expect(product.weightGrams).toBe(260);
      expect(product.availableSizes).toEqual([40, 41, 42]);
    });
  });

  describe("Configured Live Supabase Query Execution", () => {
    it("returns mapped products with source 'supabase' when database query succeeds", async () => {
      const mockClient = createMockSupabaseClient({
        productsResult: { data: [sampleDbProductRow], error: null },
        imagesResult: { data: [sampleDbImageRow], error: null },
        visualResult: { data: [sampleDbVisualRow], error: null },
      });

      const result = await loadActiveCatalogue(mockClient);

      expect(result.success).toBe(true);
      if (!result.success) return;

      expect(result.source).toBe("supabase");
      expect(result.products).toHaveLength(1);
      expect(result.products[0].id).toBe(sampleDbProductRow.id);
      expect(result.products[0].images).toHaveLength(1);
      expect(result.products[0].images[0].publicUrl).toBe(sampleDbImageRow.public_url);
      expect(result.products[0].approvedVisualAttributes?.ownerReviewed).toBe(true);
    });
  });

  describe("Configured Query Failure Handling (No Silent Fallback)", () => {
    it("returns typed failure when products query returns a database error", async () => {
      const mockClient = createMockSupabaseClient({
        productsResult: { data: null, error: { message: "database offline: connection refused" } },
      });

      const result = await loadActiveCatalogue(mockClient);

      expect(result.success).toBe(false);
      if (result.success) return;

      expect(result.source).toBe("supabase");
      expect(result.code).toBe("PRODUCTS_QUERY_ERROR");
      expect(result.error).toBe("The live product catalogue is temporarily unavailable.");
      expect(result.error).not.toContain("connection refused");
    });

    it("returns typed failure when images query returns a database error", async () => {
      const mockClient = createMockSupabaseClient({
        productsResult: { data: [sampleDbProductRow], error: null },
        imagesResult: { data: null, error: { message: "permission denied for relation product_images" } },
      });

      const result = await loadActiveCatalogue(mockClient);

      expect(result.success).toBe(false);
      if (result.success) return;

      expect(result.source).toBe("supabase");
      expect(result.code).toBe("IMAGES_QUERY_ERROR");
      expect(result.error).not.toContain("permission denied");
    });

    it("returns typed failure when visual analysis query returns a database error", async () => {
      const mockClient = createMockSupabaseClient({
        productsResult: { data: [sampleDbProductRow], error: null },
        imagesResult: { data: [sampleDbImageRow], error: null },
        visualResult: { data: null, error: { message: "relation product_visual_analysis does not exist" } },
      });

      const result = await loadActiveCatalogue(mockClient);

      expect(result.success).toBe(false);
      if (result.success) return;

      expect(result.source).toBe("supabase");
      expect(result.code).toBe("VISUAL_ANALYSIS_QUERY_ERROR");
    });

    it("returns typed failure when client throws an unhandled exception", async () => {
      const mockClient = createMockSupabaseClient({
        throwOnTable: "products",
      });

      const result = await loadActiveCatalogue(mockClient);

      expect(result.success).toBe(false);
      if (result.success) return;

      expect(result.source).toBe("supabase");
      expect(result.code).toBe("QUERY_EXCEPTION");
      expect(result.error).not.toContain("Connection timeout");
    });
  });

  describe("Incomplete and Invalid Data Detection", () => {
    it("returns typed failure when active products list is empty", async () => {
      const mockClient = createMockSupabaseClient({
        productsResult: { data: [], error: null },
      });

      const result = await loadActiveCatalogue(mockClient);

      expect(result.success).toBe(false);
      if (result.success) return;

      expect(result.source).toBe("supabase");
      expect(result.code).toBe("EMPTY_CATALOGUE");
    });

    it("returns typed failure when product rows are corrupted or missing essential fields", async () => {
      const corruptedRow = {
        ...sampleDbProductRow,
        name: "",
      };

      const mockClient = createMockSupabaseClient({
        productsResult: { data: [corruptedRow], error: null },
      });

      const result = await loadActiveCatalogue(mockClient);

      expect(result.success).toBe(false);
      if (result.success) return;

      expect(result.source).toBe("supabase");
      expect(result.code).toBe("INVALID_PRODUCT_DATA");
      expect(result.error).toContain("missing required fields");
    });

    it("returns typed failure when price is missing or NaN", async () => {
      const nanPriceRow = {
        ...sampleDbProductRow,
        price_amount: NaN,
      };

      const mockClient = createMockSupabaseClient({
        productsResult: { data: [nanPriceRow], error: null },
      });

      const result = await loadActiveCatalogue(mockClient);

      expect(result.success).toBe(false);
      if (result.success) return;

      expect(result.source).toBe("supabase");
      expect(result.code).toBe("INVALID_PRODUCT_DATA");
    });

    it("returns typed failure when an active product has no primary image", async () => {
      const mockClient = createMockSupabaseClient({
        productsResult: { data: [sampleDbProductRow], error: null },
        imagesResult: { data: [], error: null },
        visualResult: { data: [sampleDbVisualRow], error: null },
      });

      const result = await loadActiveCatalogue(mockClient);

      expect(result.success).toBe(false);
      if (result.success) return;

      expect(result.code).toBe("MISSING_PRIMARY_IMAGE");
      expect(result.error).toBe("The live product catalogue is incomplete.");
    });
  });
});
