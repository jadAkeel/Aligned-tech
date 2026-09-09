import { CATALOGUE_PRODUCTS } from "@/features/catalog/components/catalog-data";
import {
  getProductUuid,
  getProductImageUuid,
  getProductVisualAnalysisUuid,
  getProductVariantUuid,
  type CatalogueSlug,
} from "./product-mapper";

function escapeSqlString(str: string): string {
  return "'" + str.replace(/'/g, "''") + "'";
}

function escapeSqlArray(arr: (string | number)[]): string {
  if (arr.length === 0) return "'{}'";
  const elements = arr.map((item) => {
    if (typeof item === "number") return item.toString();
    return '"' + item.replace(/"/g, '\\"') + '"';
  });
  return escapeSqlString("{" + elements.join(",") + "}");
}


export function generateSeedSql(): string {
  const lines: string[] = [
    "-- ============================================================================",
    "-- KicksGuide Deterministic Production Seed",
    "-- Authoritative Input: src/features/catalog/components/catalog-data.ts",
    "-- Total Products: 21",
    "-- ============================================================================",
    "",
    "-- Default Assistant Settings",
    "INSERT INTO assistant_settings (id, name, system_prompt, temperature, model_name, max_output_tokens, personality_traits, is_active)",
    "VALUES (",
    "    '00000000-0000-4000-9000-000000000001',",
    "    'default',",
    "    'You are KicksGuide boutique concierge in Beirut, assisting sneaker enthusiasts with honest, factual guidance in Lebanese Arabizi, Arabic, and English.',",
    "    0.20,",
    "    'gemini-3.5-flash',",
    "    1024,",
    "    '{\"tone\": \"warm\", \"expertise\": \"expert\", \"dialect\": \"lebanese_arabizi\"}'::jsonb,",
    "    true",
    ")",
    "ON CONFLICT (name) DO UPDATE SET",
    "    system_prompt = EXCLUDED.system_prompt,",
    "    temperature = EXCLUDED.temperature,",
    "    model_name = EXCLUDED.model_name,",
    "    updated_at = now();",
    "",
  ];

  CATALOGUE_PRODUCTS.forEach((product, idx) => {
    const productIndex = idx + 1;
    const productUuid = getProductUuid(product.slug as CatalogueSlug);
    const imageUuid = getProductImageUuid(productIndex);
    const visualUuid = getProductVisualAnalysisUuid(productIndex);
    const primaryImage = product.images[0];
    const visual = product.approvedVisualAttributes;

    lines.push(`-- ----------------------------------------------------------------------------`);
    lines.push(`-- Product ${productIndex}/21: ${product.name} (${product.slug})`);
    lines.push(`-- ----------------------------------------------------------------------------`);


    lines.push(`INSERT INTO products (`);
    lines.push(`    id, slug, sku, name, status, use_group, description, price_amount, currency,`);
    lines.push(`    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,`);
    lines.push(`    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,`);
    lines.push(`    cushioning_level, support_level, flexibility_level, grip_level, breathable,`);
    lines.push(`    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status`);
    lines.push(`) VALUES (`);
    lines.push(`    '${productUuid}',`);
    lines.push(`    ${escapeSqlString(product.slug)},`);
    lines.push(`    ${escapeSqlString(product.sku)},`);
    lines.push(`    ${escapeSqlString(product.name)},`);
    lines.push(`    ${escapeSqlString(product.status)},`);
    lines.push(`    ${escapeSqlString(product.useGroup)},`);
    lines.push(`    ${escapeSqlString(product.description)},`);
    lines.push(`    ${product.priceAmount},`);
    lines.push(`    'USD',`);
    lines.push(`    ${escapeSqlString(product.genderFit)},`);
    lines.push(`    ARRAY[${product.availableSizes.join(", ")}]::numeric[],`);
    lines.push(`    ${escapeSqlString(product.primaryColor)},`);
    lines.push(`    ${escapeSqlArray(product.secondaryColors)}::text[],`);
    lines.push(`    ${escapeSqlString(product.upperMaterial)},`);
    lines.push(`    ${escapeSqlString(product.outsoleMaterial)},`);
    lines.push(`    ${escapeSqlString(product.closureType)},`);
    lines.push(`    ${escapeSqlString(product.ankleProfile)},`);
    lines.push(`    ${escapeSqlString(product.toeShape)},`);
    lines.push(`    ${product.weightGrams ?? "NULL"},`);
    lines.push(`    ${escapeSqlString(product.cushioningLevel)},`);
    lines.push(`    ${escapeSqlString(product.supportLevel)},`);
    lines.push(`    ${escapeSqlString(product.flexibilityLevel)},`);
    lines.push(`    ${escapeSqlString(product.gripLevel)},`);
    lines.push(`    ${product.breathable === null ? "NULL" : product.breathable},`);
    lines.push(`    ${product.waterResistant === null ? "NULL" : product.waterResistant},`);
    lines.push(`    ${escapeSqlArray(product.bestFor)}::text[],`);
    lines.push(`    ${escapeSqlArray(product.notRecommendedFor)}::text[],`);
    lines.push(`    ${escapeSqlArray(product.visualStyleTags)}::text[],`);
    lines.push(`    ${escapeSqlString(product.stockStatus)}`);
    lines.push(`)`);
    lines.push(`ON CONFLICT (id) DO UPDATE SET`);
    lines.push(`    slug = EXCLUDED.slug,`);
    lines.push(`    sku = EXCLUDED.sku,`);
    lines.push(`    name = EXCLUDED.name,`);
    lines.push(`    status = EXCLUDED.status,`);
    lines.push(`    use_group = EXCLUDED.use_group,`);
    lines.push(`    description = EXCLUDED.description,`);
    lines.push(`    price_amount = EXCLUDED.price_amount,`);
    lines.push(`    available_sizes = EXCLUDED.available_sizes,`);
    lines.push(`    stock_status = EXCLUDED.stock_status,`);
    lines.push(`    updated_at = now();`);
    lines.push("");


    for (const size of product.availableSizes) {
      const variantUuid = getProductVariantUuid(productIndex, size);
      const variantSku = `${product.sku}-${size}`;
      lines.push(
        `INSERT INTO product_variants (id, product_id, size, stock_status, sku) ` +
          `VALUES ('${variantUuid}', '${productUuid}', ${size}, 'in_stock', ${escapeSqlString(variantSku)}) ` +
          `ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;`
      );
    }
    lines.push("");


    if (primaryImage) {
      lines.push(`INSERT INTO product_images (`);
      lines.push(`    id, product_id, storage_path, public_url, source_page_url, photographer,`);
      lines.push(`    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary`);
      lines.push(`) VALUES (`);
      lines.push(`    '${imageUuid}',`);
      lines.push(`    '${productUuid}',`);
      lines.push(`    ${escapeSqlString(primaryImage.storagePath)},`);
      lines.push(`    ${escapeSqlString(primaryImage.publicUrl)},`);
      lines.push(`    ${escapeSqlString(primaryImage.sourcePageUrl)},`);
      lines.push(`    ${escapeSqlString(primaryImage.photographer)},`);
      lines.push(`    ${primaryImage.photographerProfileUrl ? escapeSqlString(primaryImage.photographerProfileUrl) : "NULL"},`);
      lines.push(`    ${escapeSqlString(primaryImage.sourceLicense)},`);
      lines.push(`    ${escapeSqlString(primaryImage.altText)},`);
      lines.push(`    ${primaryImage.focalPointX ?? "NULL"},`);
      lines.push(`    ${primaryImage.focalPointY ?? "NULL"},`);
      lines.push(`    true`);
      lines.push(`)`);
      lines.push(`ON CONFLICT (id) DO UPDATE SET`);
      lines.push(`    public_url = EXCLUDED.public_url,`);
      lines.push(`    storage_path = EXCLUDED.storage_path,`);
      lines.push(`    alt_text = EXCLUDED.alt_text;`);
      lines.push("");
    }


    if (visual) {
      lines.push(`INSERT INTO product_visual_analysis (`);
      lines.push(`    id, product_id, image_id, primary_color, secondary_colors, silhouette,`);
      lines.push(`    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence`);
      lines.push(`) VALUES (`);
      lines.push(`    '${visualUuid}',`);
      lines.push(`    '${productUuid}',`);
      lines.push(`    '${imageUuid}',`);
      lines.push(`    ${escapeSqlString(visual.primaryColor)},`);
      lines.push(`    ${escapeSqlArray(visual.secondaryColors)}::text[],`);
      lines.push(`    ${escapeSqlString(visual.silhouette)},`);
      lines.push(`    ${escapeSqlArray(visual.apparentMaterials)}::text[],`);
      lines.push(`    ${escapeSqlString(visual.closureType)},`);
      lines.push(`    ${escapeSqlString(visual.ankleProfile)},`);
      lines.push(`    ${escapeSqlArray(visual.styleTags)}::text[],`);
      lines.push(`    ${visual.ownerReviewed},`);
      lines.push(`    1.000`);
      lines.push(`)`);
      lines.push(`ON CONFLICT (id) DO UPDATE SET`);
      lines.push(`    primary_color = EXCLUDED.primary_color,`);
      lines.push(`    secondary_colors = EXCLUDED.secondary_colors,`);
      lines.push(`    silhouette = EXCLUDED.silhouette,`);
      lines.push(`    apparent_materials = EXCLUDED.apparent_materials,`);
      lines.push(`    owner_reviewed = EXCLUDED.owner_reviewed;`);
      lines.push("");
    }
  });

  return lines.join("\n") + "\n";
}
