import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseServerClient } from "@/lib/supabase/client";
import { verifyOwnerAuthorization } from "@/lib/auth/server-auth";
import { resolveProductUuid } from "@/lib/persistence/product-mapper";
import type { Database } from "@/lib/supabase/types";
import { ProductFactsSchema } from "../product-fields";

export const dynamic = "force-dynamic";

const UpdateProductSchema = ProductFactsSchema.partial().extend({
  stockStatus: z.enum(["in_stock", "low_stock", "out_of_stock"]).optional(),
  status: z.enum(["active", "archived", "draft"]).optional(),
}).strict();

const ProductSlugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100);

interface RouteContext {
  params: Promise<{ id: string }>;
}


export async function PATCH(request: Request, context: RouteContext) {

  const auth = await verifyOwnerAuthorization(request);
  if (!auth.authorized) {
    return NextResponse.json(
      { error: auth.error || "Forbidden: Owner permissions required" },
      { status: auth.status }
    );
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing product ID" }, { status: 400 });
  }


  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request payload" },
      { status: 400 }
    );
  }

  const parsed = UpdateProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid update parameters",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const updates = parsed.data;
  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "No update fields provided" },
      { status: 400 }
    );
  }

  const client = getSupabaseServerClient();
  if (!client) {
    return NextResponse.json(
      {
        error:
          "Database connection unconfigured. Configure Supabase credentials in .env.local to persist product updates.",
      },
      { status: 503 }
    );
  }


  const mappedUuid = resolveProductUuid(id);
  const isUuid = z.string().uuid().safeParse(id).success;
  const isSlug = ProductSlugSchema.safeParse(id).success;
  if (!mappedUuid && !isUuid && !isSlug) {
    return NextResponse.json({ error: "Invalid product identifier" }, { status: 400 });
  }

  const dbUpdates: Database["public"]["Tables"]["products"]["Update"] = {};
  for (const [key, value] of Object.entries(updates)) {
    if (key === "status" || key === "stockStatus") continue;
    const databaseKey = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
    Object.assign(dbUpdates, { [databaseKey]: value });
  }
  if (updates.priceAmount !== undefined) {
    dbUpdates.price_amount = updates.priceAmount;
  }
  if (updates.stockStatus !== undefined) {
    dbUpdates.stock_status = updates.stockStatus;
  }
  if (updates.status !== undefined) {
    if (updates.status === "active") {
      const productLookup = client.from("products").select("id");
      const { data: targetRows, error: targetError } = mappedUuid || isUuid
        ? await productLookup.eq("id", mappedUuid || id).limit(1)
        : await productLookup.eq("slug", id).limit(1);
      if (targetError) {
        return NextResponse.json({ error: "Could not verify product assets before publishing" }, { status: 503 });
      }
      const targetId = targetRows?.[0]?.id;
      if (!targetId) {
        return NextResponse.json({ error: `Product not found with identifier: ${id}` }, { status: 404 });
      }
      const { data: primaryImages, error: imageError } = await client
        .from("product_images")
        .select("id, public_url, source_page_url, photographer, source_license, retrieved_at")
        .eq("product_id", targetId)
        .eq("is_primary", true)
        .limit(1);
      if (imageError) {
        return NextResponse.json({ error: "Could not verify product image before publishing" }, { status: 503 });
      }
      const img = primaryImages?.[0];
      const hasValidProvenance =
        Boolean(img?.public_url?.trim()) &&
        Boolean(img?.source_page_url?.trim()) &&
        Boolean(img?.photographer?.trim()) &&
        (img?.source_license === "pexels" || img?.source_license === "unsplash") &&
        Boolean(img?.retrieved_at?.trim());

      if (!img || !hasValidProvenance) {
        return NextResponse.json(
          {
            error:
              "Cannot publish draft: Add a real licensed primary image with complete provenance metadata (source license, photographer, and source page URL) before publishing.",
            code: "MISSING_PRIMARY_IMAGE_OR_PROVENANCE",
          },
          { status: 422 }
        );
      }


      const { data: variants, error: variantError } = await client
        .from("product_variants")
        .select("id, size")
        .eq("product_id", targetId)
        .gt("size", 0)
        .limit(1);

      if (variantError) {
        return NextResponse.json({ error: "Could not verify product variants before publishing" }, { status: 503 });
      }

      if (!variants || variants.length === 0) {
        return NextResponse.json(
          {
            error:
              "Cannot publish draft: Configure at least one valid product variant/size in inventory before publishing.",
            code: "MISSING_PRODUCT_VARIANTS",
          },
          { status: 422 }
        );
      }
    }
    dbUpdates.status = updates.status;
  }
  dbUpdates.updated_at = new Date().toISOString();

  const updateQuery = client
    .from("products")
    .update(dbUpdates)
    .select("id, slug, name, price_amount, stock_status, status, updated_at");

  const { data, error } = mappedUuid || isUuid
    ? await updateQuery.eq("id", mappedUuid || id)
    : await updateQuery.eq("slug", id);

  if (error) {
    console.error("Catalogue product update failed", error.code || "database_error");
    return NextResponse.json(
      { error: "The product update could not be saved." },
      { status: 500 }
    );
  }

  if (!data || data.length === 0) {
    return NextResponse.json(
      { error: `Product not found with identifier: ${id}` },
      { status: 404 }
    );
  }

  return NextResponse.json({
    success: true,
    message: `Product ${data[0].name} updated successfully.`,
    product: data[0],
  });
}
