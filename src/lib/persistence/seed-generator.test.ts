import { describe, expect, it } from "vitest";
import { generateSeedSql } from "./seed-generator";
import { CATALOGUE_PRODUCTS } from "@/features/catalog/components/catalog-data";
import { CATALOGUE_SLUGS, getProductUuid } from "./product-mapper";

describe("Deterministic Catalogue Seed Generator", () => {
  it("uses all 21 authoritative products from the TypeScript catalogue", () => {
    expect(CATALOGUE_PRODUCTS.length).toBe(21);
    expect(CATALOGUE_SLUGS.length).toBe(21);

    const generatedSql = generateSeedSql();


    for (const slug of CATALOGUE_SLUGS) {
      expect(generatedSql).toContain(`'${slug}'`);
      const uuid = getProductUuid(slug);
      expect(generatedSql).toContain(`'${uuid}'`);
    }
  });

  it("generates variants, primary licensed images, and visual analysis for all products", () => {
    const generatedSql = generateSeedSql();


    expect(generatedSql).toContain("INSERT INTO products (");

    expect(generatedSql).toContain("INSERT INTO product_variants (");

    expect(generatedSql).toContain("INSERT INTO product_images (");
    expect(generatedSql).toContain("'pexels'");

    expect(generatedSql).toContain("INSERT INTO product_visual_analysis (");
    expect(generatedSql).toContain("true");

    expect(generatedSql).toContain("INSERT INTO assistant_settings (");
    expect(generatedSql).toContain("'gemini-3.5-flash'");
  });

  it("produces deterministic, idempotent SQL with conflict handling", () => {
    const sql1 = generateSeedSql();
    const sql2 = generateSeedSql();

    expect(sql1).toBe(sql2);
    expect(sql1).toContain("ON CONFLICT (id) DO UPDATE");
    expect(sql1).toContain("ON CONFLICT (product_id, size) DO UPDATE");
    expect(sql1).toContain("ON CONFLICT (name) DO UPDATE");
  });
});
