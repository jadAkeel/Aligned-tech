import { NextResponse } from "next/server";
import { z } from "zod";
import { loadActiveCatalogue, loadOwnerCatalogue } from "@/lib/persistence/catalogue-repository";
import { getSupabaseServerClient } from "@/lib/supabase/client";
import { verifyOwnerAuthorization } from "@/lib/auth/server-auth";
import { randomUUID } from "node:crypto";

import { enforceDistributedRateLimit, CATALOG_RATE_LIMIT } from "@/lib/security/rate-limiter";

export const dynamic = "force-dynamic";

const CreateProductSchema = z.object({
  name: z.string().trim().min(2).max(120),
  sku: z.string().trim().min(2).max(64).regex(/^[A-Za-z0-9_-]+$/),
  slug: z.string().trim().min(2).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  useGroup: z.enum([
    "road_running",
    "walking",
    "training_gym",
    "lifestyle_casual",
    "trail_outdoor",
    "court_basketball",
    "skate_retro",
  ]),
  priceAmount: z.number().positive(),
  primaryColor: z.string().trim().min(2).max(80),
  upperMaterial: z.string().trim().min(2).max(120),
  cushioningLevel: z.enum(["low", "medium", "high", "unknown"]).default("unknown"),
  description: z.string().trim().max(1200).optional(),
}).strict();


export async function GET(request?: Request) {
  if (request) {
    const rateLimitResponse = await enforceDistributedRateLimit(
      request,
      "catalog",
      CATALOG_RATE_LIMIT
    );
    if (rateLimitResponse) return rateLimitResponse;
  }

  const ownerScope = request && new URL(request.url).searchParams.get("scope") === "owner";
  if (ownerScope) {
    const auth = await verifyOwnerAuthorization(request);
    if (!auth.authorized) return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const result = ownerScope ? await loadOwnerCatalogue() : await loadActiveCatalogue();

  if (!result.success) {
    return NextResponse.json(
      { error: result.error, code: result.code },
      { status: 503 }
    );
  }

  return NextResponse.json({
    success: true,
    source: result.source,
    products: result.products,
  });
}


export async function POST(request: Request) {

  const auth = await verifyOwnerAuthorization(request);
  if (!auth.authorized) {
    return NextResponse.json(
      { error: auth.error || "Forbidden: Owner permissions required" },
      { status: auth.status }
    );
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

  const parsed = CreateProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Product validation failed",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const slug =
    data.slug ||
    data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

  const client = getSupabaseServerClient();
  if (!client) {
    return NextResponse.json(
      {
        error:
          "Database connection unconfigured. Please configure Supabase credentials in .env.local to persist new silhouettes.",
      },
      { status: 503 }
    );
  }


  const productId = randomUUID();
  const { error: insertErr } = await client.from("products").insert({
    id: productId,
    name: data.name,
    sku: data.sku,
    slug,
    use_group: data.useGroup,
    price_amount: data.priceAmount,
    primary_color: data.primaryColor,
    upper_material: data.upperMaterial,
    cushioning_level: data.cushioningLevel,
    description:
      data.description || "",
    currency: "USD",
    gender_fit: "unisex",
    closure_type: "unknown",
    outsole_material: "unknown",


    status: "draft",
    stock_status: "out_of_stock",
    available_sizes: [],
  });

  if (insertErr) {
    console.error("Catalogue product insert failed", insertErr.code || "database_error");
    return NextResponse.json(
      { error: "The product could not be saved." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      success: true,
      message: `Product ${data.name} created as a draft. Add a licensed primary image and review its visual attributes before publishing.`,
      productId,
      slug,
    },
    { status: 201 }
  );
}
