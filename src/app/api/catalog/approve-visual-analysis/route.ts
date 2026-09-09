import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseServerClient } from "@/lib/supabase/client";
import { verifyOwnerAuthorization } from "@/lib/auth/server-auth";
import { resolveProductUuid } from "@/lib/persistence/product-mapper";
import { randomUUID } from "node:crypto";
import type { Database } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

const ApproveAnalysisSchema = z.object({
  productId: z.string().trim().min(1).max(100),
  silhouette: z.string().trim().min(1).max(200),
  apparentMaterials: z.array(z.string().trim().min(1).max(100)).min(1).max(12),
  primaryColor: z.string().trim().min(1).max(80),
  secondaryColors: z.array(z.string().trim().min(1).max(80)).max(12).default([]),
  closureType: z.string().trim().min(1).max(80),
  ankleProfile: z.enum(["low", "mid", "high", "unknown"]).default("low"),
  styleTags: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  confidence: z.number().min(0).max(1).default(0.95),
}).strict();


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

  const parsed = ApproveAnalysisSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed for visual analysis approval",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const client = getSupabaseServerClient();
  if (!client) {
    return NextResponse.json(
      {
        error:
          "Database connection unconfigured. Configure Supabase credentials in .env.local to persist approved visual attributes.",
      },
      { status: 503 }
    );
  }

  const targetUuid = resolveProductUuid(data.productId) || data.productId;


  const { data: existingAnalysis } = await client
    .from("product_visual_analysis")
    .select("id, image_id")
    .eq("product_id", targetUuid)
    .maybeSingle();

  let imageId = existingAnalysis?.image_id;
  if (!imageId) {

    const { data: primaryImg } = await client
      .from("product_images")
      .select("id")
      .eq("product_id", targetUuid)
      .eq("is_primary", true)
      .maybeSingle();
    imageId = primaryImg?.id || randomUUID();
  }

  const analysisRow: Database["public"]["Tables"]["product_visual_analysis"]["Insert"] = {
    id: existingAnalysis?.id || randomUUID(),
    product_id: targetUuid,
    image_id: imageId,
    primary_color: data.primaryColor,
    secondary_colors: data.secondaryColors,
    silhouette: data.silhouette,
    apparent_materials: data.apparentMaterials,
    closure_type: data.closureType,
    ankle_profile: data.ankleProfile,
    style_tags: data.styleTags,
    owner_reviewed: true,
    confidence: data.confidence,
    raw_analysis: {
      approved_by: auth.user?.id || "owner",
      approved_at: new Date().toISOString(),
    },
    updated_at: new Date().toISOString(),
  };

  const { error: upsertErr } = await client
    .from("product_visual_analysis")
    .upsert(analysisRow, { onConflict: "product_id" });

  if (upsertErr) {
    console.error("Visual analysis approval failed", upsertErr.code || "database_error");
    return NextResponse.json(
      { error: "The visual analysis approval could not be saved." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    message: "Visual analysis approved and persisted successfully.",
    analysis: analysisRow,
  });
}
