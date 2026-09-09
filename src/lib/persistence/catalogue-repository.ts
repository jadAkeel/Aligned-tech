import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseServerClient } from "../supabase/client";
import type {
  Database,
  DbProductImageRow,
  DbProductVisualAnalysisRow,
} from "../supabase/types";
import type { Product } from "@/lib/domain/product";
import { CATALOGUE_PRODUCTS } from "@/features/catalog/components/catalog-data";
import { mapDbProductToProduct } from "./product-mapper";

export type CatalogueSource = "supabase" | "static_fallback";

export interface CatalogueSuccessResult {
  success: true;
  source: CatalogueSource;
  products: Product[];
  data: Product[];
}

export interface CatalogueFailureResult {
  success: false;
  source: "supabase";
  error: string;
  code: string;
}

export type CatalogueLoadResult = CatalogueSuccessResult | CatalogueFailureResult;

const CATALOGUE_UNAVAILABLE_MESSAGE =
  "The live product catalogue is temporarily unavailable.";

let testClientOverride: SupabaseClient<Database> | null | undefined = undefined;


export function setCatalogueClientOverrideForTesting(
  client: SupabaseClient<Database> | null | undefined
): void {
  testClientOverride = client;
}


export async function loadActiveCatalogue(
  clientOverride?: SupabaseClient<Database> | null
): Promise<CatalogueLoadResult> {
  return loadCatalogue(false, clientOverride);
}


export async function loadOwnerCatalogue(
  clientOverride?: SupabaseClient<Database> | null
): Promise<CatalogueLoadResult> {
  return loadCatalogue(true, clientOverride);
}

async function loadCatalogue(
  includeUnpublished: boolean,
  clientOverride?: SupabaseClient<Database> | null
): Promise<CatalogueLoadResult> {
  const client =
    clientOverride !== undefined
      ? clientOverride
      : testClientOverride !== undefined
      ? testClientOverride
      : getSupabaseServerClient();


  if (!client) {
    return {
      success: true,
      source: "static_fallback",
      products: CATALOGUE_PRODUCTS,
      data: CATALOGUE_PRODUCTS,
    };
  }


  try {
    const productQuery = client.from("products").select("*");
    const [productsRes, imagesRes, visualRes, variantsRes] = await Promise.all([
      (includeUnpublished ? productQuery : productQuery.eq("status", "active"))
        .order("created_at", { ascending: true }),
      client
        .from("product_images")
        .select("*")
        .eq("is_primary", true),
      client
        .from("product_visual_analysis")
        .select("*")
        .eq("owner_reviewed", true),
      client.from("product_variants").select("product_id, size, stock_status"),
    ]);

    if (productsRes.error) {
      return {
        success: false,
        source: "supabase",
        error: CATALOGUE_UNAVAILABLE_MESSAGE,
        code: "PRODUCTS_QUERY_ERROR",
      };
    }

    if (imagesRes.error) {
      return {
        success: false,
        source: "supabase",
        error: CATALOGUE_UNAVAILABLE_MESSAGE,
        code: "IMAGES_QUERY_ERROR",
      };
    }

    if (visualRes.error) {
      return {
        success: false,
        source: "supabase",
        error: CATALOGUE_UNAVAILABLE_MESSAGE,
        code: "VISUAL_ANALYSIS_QUERY_ERROR",
      };
    }

    if (variantsRes.error) {
      return { success: false, source: "supabase", error: CATALOGUE_UNAVAILABLE_MESSAGE, code: "VARIANTS_QUERY_ERROR" };
    }

    const rawProducts = productsRes.data;
    if (
      !rawProducts ||
      !Array.isArray(rawProducts) ||
      (!includeUnpublished && rawProducts.length === 0)
    ) {
      return {
        success: false,
        source: "supabase",
        error: "Active catalogue is empty or incomplete in Supabase database",
        code: "EMPTY_CATALOGUE",
      };
    }


    const imagesByProductId = new Map<string, DbProductImageRow[]>();
    for (const img of imagesRes.data || []) {
      if (!img.product_id) continue;
      const list = imagesByProductId.get(img.product_id) || [];
      list.push(img);
      imagesByProductId.set(img.product_id, list);
    }


    const visualByProductId = new Map<string, DbProductVisualAnalysisRow>();
    for (const vis of visualRes.data || []) {
      if (!vis.product_id) continue;
      if (!visualByProductId.has(vis.product_id)) {
        visualByProductId.set(vis.product_id, vis);
      }
    }


    const variantsByProductId = new Map<string, Array<{ size: number; stock_status: string }>>();
    for (const variant of variantsRes.data || []) {
      if (!variant.product_id || variant.stock_status === "out_of_stock") continue;
      const list = variantsByProductId.get(variant.product_id) || [];
      list.push(variant);
      variantsByProductId.set(variant.product_id, list);
    }


    const mappedProducts: Product[] = [];
    for (const row of rawProducts) {
      if (
        !row.id ||
        !row.slug ||
        !row.name ||
        !row.use_group ||
        row.price_amount === null ||
        row.price_amount === undefined ||
        isNaN(Number(row.price_amount))
      ) {
        return {
          success: false,
          source: "supabase",
          error: `Corrupted catalogue record: product ${row.id || row.slug || "unknown"} is missing required fields`,
          code: "INVALID_PRODUCT_DATA",
        };
      }

      const productImages =
        imagesByProductId.get(row.id) ||
        imagesByProductId.get(row.slug) ||
        [];
      const productVisual =
        visualByProductId.get(row.id) ||
        visualByProductId.get(row.slug) ||
        null;

      if (!includeUnpublished && productImages.length === 0) {
        return {
          success: false,
          source: "supabase",
          error: "The live product catalogue is incomplete.",
          code: "MISSING_PRIMARY_IMAGE",
        };
      }

      const product = mapDbProductToProduct(row, productImages, productVisual);
      const availableVariants = variantsByProductId.get(row.id) || [];
      product.availableSizes = [...new Set(availableVariants.map((variant) => Number(variant.size)))].sort((a, b) => a - b);
      if (availableVariants.length === 0) product.stockStatus = "out_of_stock";
      mappedProducts.push(product);
    }

    return {
      success: true,
      source: "supabase",
      products: mappedProducts,
      data: mappedProducts,
    };
  } catch {
    return {
      success: false,
      source: "supabase",
      error: CATALOGUE_UNAVAILABLE_MESSAGE,
      code: "QUERY_EXCEPTION",
    };
  }
}


export const getActiveCatalogue = loadActiveCatalogue;
