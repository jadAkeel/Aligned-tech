import type {
  Product,
  ProductImage,
  ApprovedVisualAttributes,
} from "@/lib/domain/product";
import type {
  DbProductRow,
  DbProductImageRow,
  DbProductVisualAnalysisRow,
} from "../supabase/types";


export const CATALOGUE_SLUGS = [
  "pace-one",
  "tempo-grid",
  "aero-mile",
  "daily-step",
  "city-glide",
  "longway",
  "core-lift",
  "flex-circuit",
  "stable-rep",
  "mono-low",
  "canvas-shift",
  "metro-court",
  "ridge-grip",
  "dustline",
  "terra-run",
  "pivot-high",
  "court-drive",
  "bounce-guard",
  "deck-low",
  "gum-classic",
  "block-90",
] as const;

export type CatalogueSlug = (typeof CATALOGUE_SLUGS)[number];

const SLUG_TO_UUID: Record<CatalogueSlug, string> = {
  "pace-one": "00000000-0000-4000-8000-000000000001",
  "tempo-grid": "00000000-0000-4000-8000-000000000002",
  "aero-mile": "00000000-0000-4000-8000-000000000003",
  "daily-step": "00000000-0000-4000-8000-000000000004",
  "city-glide": "00000000-0000-4000-8000-000000000005",
  longway: "00000000-0000-4000-8000-000000000006",
  "core-lift": "00000000-0000-4000-8000-000000000007",
  "flex-circuit": "00000000-0000-4000-8000-000000000008",
  "stable-rep": "00000000-0000-4000-8000-000000000009",
  "mono-low": "00000000-0000-4000-8000-000000000010",
  "canvas-shift": "00000000-0000-4000-8000-000000000011",
  "metro-court": "00000000-0000-4000-8000-000000000012",
  "ridge-grip": "00000000-0000-4000-8000-000000000013",
  dustline: "00000000-0000-4000-8000-000000000014",
  "terra-run": "00000000-0000-4000-8000-000000000015",
  "pivot-high": "00000000-0000-4000-8000-000000000016",
  "court-drive": "00000000-0000-4000-8000-000000000017",
  "bounce-guard": "00000000-0000-4000-8000-000000000018",
  "deck-low": "00000000-0000-4000-8000-000000000019",
  "gum-classic": "00000000-0000-4000-8000-000000000020",
  "block-90": "00000000-0000-4000-8000-000000000021",
};

const UUID_TO_SLUG: Record<string, CatalogueSlug> = Object.fromEntries(
  Object.entries(SLUG_TO_UUID).map(([slug, uuid]) => [uuid, slug as CatalogueSlug])
);


const TS_ID_TO_SLUG: Record<string, CatalogueSlug> = Object.fromEntries(
  CATALOGUE_SLUGS.map((slug) => [`prod_${slug.replace(/-/g, "_")}`, slug])
);


export function resolveProductUuid(identifier: string | null | undefined): string | null {
  if (!identifier || typeof identifier !== "string") {
    return null;
  }

  const trimmed = identifier.trim();


  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(trimmed)) {
    return trimmed;
  }


  if (UUID_TO_SLUG[trimmed]) {
    return trimmed;
  }


  if (SLUG_TO_UUID[trimmed as CatalogueSlug]) {
    return SLUG_TO_UUID[trimmed as CatalogueSlug];
  }


  const slugFromTsId = TS_ID_TO_SLUG[trimmed];
  if (slugFromTsId && SLUG_TO_UUID[slugFromTsId]) {
    return SLUG_TO_UUID[slugFromTsId];
  }


  const normalized = trimmed.toLowerCase().replace(/^prod[_-]/, "").replace(/_/g, "-");
  if (SLUG_TO_UUID[normalized as CatalogueSlug]) {
    return SLUG_TO_UUID[normalized as CatalogueSlug];
  }

  return null;
}


export function getProductUuid(slug: CatalogueSlug): string {
  return SLUG_TO_UUID[slug];
}


export function getProductImageUuid(index: number): string {
  const padded = index.toString().padStart(12, "0");
  return `00000000-0000-4000-a000-${padded}`;
}


export function getProductVisualAnalysisUuid(index: number): string {
  const padded = index.toString().padStart(12, "0");
  return `00000000-0000-4000-b000-${padded}`;
}


export function getProductVariantUuid(productIndex: number, size: number): string {
  const pPad = productIndex.toString().padStart(6, "0");
  const sPad = Math.round(size * 10).toString().padStart(6, "0");
  return `00000000-0000-4000-c000-${pPad}${sPad}`;
}


export function mapDbImageToProductImage(img: DbProductImageRow): ProductImage {
  return {
    id: img.id,
    productId: img.product_id,
    storagePath: img.storage_path,
    publicUrl: img.public_url,
    sourcePageUrl: img.source_page_url,
    photographer: img.photographer,
    photographerProfileUrl: img.photographer_profile_url ?? null,
    sourceLicense: img.source_license as "pexels" | "unsplash",
    retrievedAt: img.retrieved_at,
    altText: img.alt_text,
    focalPointX:
      img.focal_point_x !== null && img.focal_point_x !== undefined
        ? Number(img.focal_point_x)
        : null,
    focalPointY:
      img.focal_point_y !== null && img.focal_point_y !== undefined
        ? Number(img.focal_point_y)
        : null,
    isPrimary: Boolean(img.is_primary),
  };
}


export function mapDbVisualAnalysisToDomain(
  vis: DbProductVisualAnalysisRow
): ApprovedVisualAttributes {
  return {
    primaryColor: vis.primary_color,
    secondaryColors: Array.isArray(vis.secondary_colors) ? vis.secondary_colors : [],
    silhouette: vis.silhouette,
    apparentMaterials: Array.isArray(vis.apparent_materials) ? vis.apparent_materials : [],
    closureType: vis.closure_type,
    ankleProfile: vis.ankle_profile,
    styleTags: Array.isArray(vis.style_tags) ? vis.style_tags : [],
    ownerReviewed: Boolean(vis.owner_reviewed),
  };
}


export function mapDbProductToProduct(
  productRow: DbProductRow,
  images: DbProductImageRow[] = [],
  visualAnalysis?: DbProductVisualAnalysisRow | null
): Product {
  const primaryImages = images
    .filter((img) => img.is_primary)
    .map(mapDbImageToProductImage);

  const mappedImages =
    primaryImages.length > 0
      ? primaryImages
      : images.map(mapDbImageToProductImage);

  const approvedVisualAttributes = visualAnalysis
    ? mapDbVisualAnalysisToDomain(visualAnalysis)
    : null;

  return {
    id: productRow.id,
    slug: productRow.slug,
    sku: productRow.sku,
    name: productRow.name,
    status: productRow.status,
    useGroup: productRow.use_group,
    description: productRow.description,
    priceAmount: Number(productRow.price_amount),
    currency: productRow.currency || "USD",
    genderFit: productRow.gender_fit,
    availableSizes: Array.isArray(productRow.available_sizes)
      ? productRow.available_sizes.map(Number)
      : [],
    primaryColor: productRow.primary_color,
    secondaryColors: Array.isArray(productRow.secondary_colors)
      ? productRow.secondary_colors
      : [],
    upperMaterial: productRow.upper_material,
    outsoleMaterial: productRow.outsole_material,
    closureType: productRow.closure_type,
    ankleProfile: productRow.ankle_profile,
    toeShape: productRow.toe_shape,
    weightGrams:
      productRow.weight_grams !== null && productRow.weight_grams !== undefined
        ? Number(productRow.weight_grams)
        : null,
    cushioningLevel: productRow.cushioning_level,
    supportLevel: productRow.support_level,
    flexibilityLevel: productRow.flexibility_level,
    gripLevel: productRow.grip_level,
    breathable: productRow.breathable ?? null,
    waterResistant: productRow.water_resistant ?? null,
    bestFor: Array.isArray(productRow.best_for) ? productRow.best_for : [],
    notRecommendedFor: Array.isArray(productRow.not_recommended_for)
      ? productRow.not_recommended_for
      : [],
    visualStyleTags: Array.isArray(productRow.visual_style_tags)
      ? productRow.visual_style_tags
      : [],
    stockStatus: productRow.stock_status,
    images: mappedImages,
    approvedVisualAttributes,
    createdAt: productRow.created_at,
    updatedAt: productRow.updated_at,
  };
}
