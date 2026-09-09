import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseServerClient } from "@/lib/supabase/client";
import { verifyOwnerAuthorization } from "@/lib/auth/server-auth";
import { resolveProductUuid } from "@/lib/persistence/product-mapper";
import { isSupportedImageUrl, isSupportedSourcePage } from "../../../image-source";

export const dynamic = "force-dynamic";

const AddImageSchema = z
  .object({
    storagePath: z.string().trim().min(3).max(255),
    publicUrl: z.string().trim().url(),
    sourcePageUrl: z.string().trim().url(),
    photographer: z.string().trim().min(2).max(100),
    photographerProfileUrl: z.string().trim().url().optional().nullable(),
    sourceLicense: z.enum(["pexels", "unsplash"]),
    retrievedAt: z
      .string()
      .datetime()
      .optional()
      .default(() => new Date().toISOString()),
    altText: z.string().trim().min(5).max(255),
    isPrimary: z.boolean().default(true),
    focalPointX: z.number().min(0).max(1).optional().nullable(),
    focalPointY: z.number().min(0).max(1).optional().nullable(),
  })
  .strict().refine((data) => isSupportedImageUrl(data.publicUrl, data.sourceLicense) && isSupportedSourcePage(data.sourcePageUrl, data.sourceLicense), {
    message: "Use matching HTTPS Pexels or Unsplash image and source-page URLs.",
    path: ["publicUrl"],
  });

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
    .from("product_images")
    .select("*")
    .eq("product_id", mappedUuid)
    .order("is_primary", { ascending: false });

  if (error) {
    console.error("Catalogue image query failed", error.code || "database_error");
    return NextResponse.json({ error: "Product images could not be loaded." }, { status: 500 });
  }

  return NextResponse.json({ success: true, images: data });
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

  const parsed = AddImageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Image provenance validation failed",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const client = getSupabaseServerClient();
  if (!client) {
    return NextResponse.json(
      { error: "Database unconfigured: cannot attach product image." },
      { status: 503 }
    );
  }

  const mappedUuid = resolveProductUuid(id) || id;


  const { data: productRows } = await client
    .from("products")
    .select("id, name")
    .eq("id", mappedUuid)
    .limit(1);

  if (!productRows || productRows.length === 0) {
    return NextResponse.json(
      { error: `Product not found with identifier: ${id}` },
      { status: 404 }
    );
  }

  const data = parsed.data;

  const { data: inserted, error: insertErr } = await client.rpc("replace_product_image" as never, {
    p_product_id: mappedUuid,
    p_image: {
      storage_path: data.storagePath,
      public_url: data.publicUrl,
      source_page_url: data.sourcePageUrl,
      photographer: data.photographer,
      photographer_profile_url: data.photographerProfileUrl ?? null,
      source_license: data.sourceLicense,
      retrieved_at: data.retrievedAt,
      alt_text: data.altText,
      focal_point_x: data.focalPointX ?? null,
      focal_point_y: data.focalPointY ?? null,
      is_primary: data.isPrimary,
    },
  } as never);

  if (insertErr) {
    console.error("Catalogue image update failed", insertErr.code || "database_error");
    return NextResponse.json(
      { error: "The product image could not be saved." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      success: true,
      message: `Licensed primary image attached to product ${productRows[0].name}.`,
      image: inserted,
    },
    { status: 201 }
  );
}
