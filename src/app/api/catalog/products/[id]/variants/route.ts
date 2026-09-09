import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseServerClient } from "@/lib/supabase/client";
import { verifyOwnerAuthorization } from "@/lib/auth/server-auth";
import { resolveProductUuid } from "@/lib/persistence/product-mapper";

export const dynamic = "force-dynamic";

const AddVariantSchema = z
  .object({
    size: z.number().min(30).max(55),
    stockStatus: z.enum(["in_stock", "low_stock", "out_of_stock"]).default("in_stock"),
    sku: z.string().trim().max(64).optional().nullable(),
    priceOverride: z.null().optional(),
  })
  .strict();

interface RouteContext {
  params: Promise<{ id: string }>;
}


export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing product ID" }, { status: 400 });
  }

  const client = getSupabaseServerClient();
  if (!client) {
    return NextResponse.json(
      { error: "Database unconfigured" },
      { status: 503 }
    );
  }

  const mappedUuid = resolveProductUuid(id) || id;

  const { data, error } = await client
    .from("product_variants")
    .select("*")
    .eq("product_id", mappedUuid)
    .order("size", { ascending: true });

  if (error) {
    console.error("Catalogue variant query failed", error.code || "database_error");
    return NextResponse.json({ error: "Product sizes could not be loaded." }, { status: 500 });
  }

  return NextResponse.json({ success: true, variants: data });
}


export async function POST(request: Request, context: RouteContext) {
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
    return NextResponse.json({ error: "Invalid JSON request payload" }, { status: 400 });
  }

  const parsed = AddVariantSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Variant validation failed",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const client = getSupabaseServerClient();
  if (!client) {
    return NextResponse.json(
      { error: "Database unconfigured: cannot create variant." },
      { status: 503 }
    );
  }

  const mappedUuid = resolveProductUuid(id) || id;


  const { data: productRows } = await client
    .from("products")
    .select("id, name, available_sizes")
    .eq("id", mappedUuid)
    .limit(1);

  if (!productRows || productRows.length === 0) {
    return NextResponse.json(
      { error: `Product not found with identifier: ${id}` },
      { status: 404 }
    );
  }

  const data = parsed.data;
  const { data: inserted, error: insertErr } = await client.rpc("save_product_variant" as never, {
    p_product_id: mappedUuid,
    p_variant: {
        size: data.size,
        stock_status: data.stockStatus,
        sku: data.sku ?? null,
        price_override: data.priceOverride ?? null,
        updated_at: new Date().toISOString(),
    },
  } as never);

  if (insertErr) {
    console.error("Catalogue variant update failed", insertErr.code || "database_error");
    return NextResponse.json(
      { error: "The product size could not be saved." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      success: true,
      message: `Variant size EU ${data.size} saved for ${productRows[0].name}.`,
      variant: inserted,
    },
    { status: 201 }
  );
}
