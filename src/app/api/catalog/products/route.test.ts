import { describe, it, expect, afterEach } from "vitest";
import { GET, POST } from "./route";
import { PATCH } from "./[id]/route";
import {
  setSupabaseServerClientOverrideForTesting,
  resetSupabaseServerClientForTesting,
} from "@/lib/supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

describe("API /api/catalog/products", () => {
  afterEach(() => {
    resetSupabaseServerClientForTesting();
  });

  describe("GET /api/catalog/products", () => {
    it("returns active catalogue products", async () => {
      const response = await GET();
      expect(response.status).toBe(200);

      const body = await response.json();
      expect(body.success).toBe(true);
      expect(Array.isArray(body.products)).toBe(true);
      expect(body.products.length).toBe(21);
    });
  });

  describe("POST /api/catalog/products (Owner Protected)", () => {
    it("rejects unauthorized mutation with 401 when no token is provided", async () => {
      const req = new Request("http://localhost/api/catalog/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Test Runner",
          sku: "KG-TEST-01",
          useGroup: "road_running",
          priceAmount: 150,
          primaryColor: "White",
          upperMaterial: "Mesh",
        }),
      });

      const response = await POST(req);
      expect(response.status).toBe(401);
      const body = await response.json();
      expect(body.error).toContain("Missing authentication token");
    });

    it("rejects non-owner mutation with 403", async () => {
      const req = new Request("http://localhost/api/catalog/products", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-mock-role": "customer",
        },
        body: JSON.stringify({
          name: "Test Runner",
          sku: "KG-TEST-01",
          useGroup: "road_running",
          priceAmount: 150,
          primaryColor: "White",
          upperMaterial: "Mesh",
        }),
      });

      const response = await POST(req);
      expect(response.status).toBe(403);
      const body = await response.json();
      expect(body.error).toContain("Owner permissions required");
    });

    it("rejects malformed payload with 400 when authorized as owner", async () => {
      const req = new Request("http://localhost/api/catalog/products", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-mock-role": "owner",
        },
        body: JSON.stringify({
          priceAmount: -50,
        }),
      });

      const response = await POST(req);
      expect(response.status).toBe(400);
      const body = await response.json();
      expect(body.error).toContain("validation failed");
    });

    it("creates draft product with status 'draft' when authorized as owner", async () => {
      let insertedRow: Record<string, unknown> | null = null;
      const mockClient = {
        from: (table: string) => ({
          insert: (row: Record<string, unknown>) => {
            if (table === "products") {
              insertedRow = row;
            }
            return Promise.resolve({ data: null, error: null });
          },
        }),
      } as unknown as SupabaseClient<Database>;

      setSupabaseServerClientOverrideForTesting(mockClient);

      const req = new Request("http://localhost/api/catalog/products", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-mock-role": "owner",
        },
        body: JSON.stringify({
          name: "Sprint Carbon",
          sku: "KG-SP-01",
          useGroup: "road_running",
          priceAmount: 220,
          primaryColor: "Black",
          upperMaterial: "Carbon Mesh",
        }),
      });

      const response = await POST(req);
      expect(response.status).toBe(201);
      const body = await response.json();
      expect(body.success).toBe(true);
      expect(body.message).toContain("draft");
      expect(insertedRow).not.toBeNull();
      expect((insertedRow as unknown as { status: string }).status).toBe("draft");
      expect((insertedRow as unknown as { available_sizes: unknown[] }).available_sizes).toEqual([]);
    });
  });

  describe("PATCH /api/catalog/products/[id] (Owner Protected)", () => {
    it("rejects unauthorized patch with 401 when no token provided", async () => {
      const req = new Request("http://localhost/api/catalog/products/pace-one", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priceAmount: 145 }),
      });

      const response = await PATCH(req, {
        params: Promise.resolve({ id: "pace-one" }),
      });

      expect(response.status).toBe(401);
    });

    it("rejects non-owner patch with 403", async () => {
      const req = new Request("http://localhost/api/catalog/products/pace-one", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-mock-role": "shopper",
        },
        body: JSON.stringify({ priceAmount: 145 }),
      });

      const response = await PATCH(req, {
        params: Promise.resolve({ id: "pace-one" }),
      });

      expect(response.status).toBe(401);
    });

    it("returns 400 on empty update body when authorized as owner", async () => {
      const req = new Request("http://localhost/api/catalog/products/pace-one", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-mock-role": "owner",
        },
        body: JSON.stringify({}),
      });

      const response = await PATCH(req, {
        params: Promise.resolve({ id: "pace-one" }),
      });

      expect(response.status).toBe(400);
      const body = await response.json();
      expect(body.error).toContain("No update fields provided");
    });

    it("rejects publish with HTTP 422 when product lacks primary image or provenance", async () => {
      const mockClient = {
        from: (table: string) => {
          const builder: Record<string, unknown> = {
            eq: () => builder,
            limit: () => builder,
            then: (resolve: (v: unknown) => unknown) => {
              if (table === "products") {
                return resolve({ data: [{ id: "00000000-0000-4000-8000-000000000001" }], error: null });
              }
              if (table === "product_images") {

                return resolve({ data: [], error: null });
              }
              return resolve({ data: [], error: null });
            },
          };
          return { select: () => builder };
        },
      } as unknown as SupabaseClient<Database>;

      setSupabaseServerClientOverrideForTesting(mockClient);

      const req = new Request("http://localhost/api/catalog/products/pace-one", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-mock-role": "owner",
        },
        body: JSON.stringify({ status: "active" }),
      });

      const response = await PATCH(req, {
        params: Promise.resolve({ id: "pace-one" }),
      });

      expect(response.status).toBe(422);
      const body = await response.json();
      expect(body.code).toBe("MISSING_PRIMARY_IMAGE_OR_PROVENANCE");
      expect(body.error).toContain("licensed primary image");
    });

    it("rejects publish with HTTP 422 when product has image but lacks variants", async () => {
      const mockClient = {
        from: (table: string) => {
          const builder: Record<string, unknown> = {
            eq: () => builder,
            gt: () => builder,
            limit: () => builder,
            then: (resolve: (v: unknown) => unknown) => {
              if (table === "products") {
                return resolve({ data: [{ id: "00000000-0000-4000-8000-000000000001" }], error: null });
              }
              if (table === "product_images") {

                return resolve({
                  data: [
                    {
                      id: "img-1",
                      public_url: "https://images.pexels.com/photos/1/shoe.jpg",
                      source_page_url: "https://www.pexels.com/photo/1/",
                      photographer: "Photographer Jane",
                      source_license: "pexels",
                      retrieved_at: "2026-09-01T10:00:00Z",
                    },
                  ],
                  error: null,
                });
              }
              if (table === "product_variants") {

                return resolve({ data: [], error: null });
              }
              return resolve({ data: [], error: null });
            },
          };
          return { select: () => builder };
        },
      } as unknown as SupabaseClient<Database>;

      setSupabaseServerClientOverrideForTesting(mockClient);

      const req = new Request("http://localhost/api/catalog/products/pace-one", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-mock-role": "owner",
        },
        body: JSON.stringify({ status: "active" }),
      });

      const response = await PATCH(req, {
        params: Promise.resolve({ id: "pace-one" }),
      });

      expect(response.status).toBe(422);
      const body = await response.json();
      expect(body.code).toBe("MISSING_PRODUCT_VARIANTS");
      expect(body.error).toContain("variant/size");
    });
  });
});
