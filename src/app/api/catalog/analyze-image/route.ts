import { NextResponse } from "next/server";
import { z } from "zod";
import { getGeminiClient, getGeminiModel, isGeminiConfigured } from "@/lib/gemini/client";
import { enforceDistributedRateLimit, IMAGE_ANALYSIS_RATE_LIMIT } from "@/lib/security/rate-limiter";
import { verifyOwnerAuthorization } from "@/lib/auth/server-auth";
import { loadOwnerCatalogue } from "@/lib/persistence/catalogue-repository";
import { isSupportedImageUrl } from "../image-source";

const AnalyzeImageRequestSchema = z
  .object({
    productId: z.string().trim().min(1).max(100),
  })
  .strict();

export interface VisualAnalysisResult {
  productId: string;
  primaryColor: string;
  secondaryColors: string[];
  silhouette: string;
  apparentMaterials: string[];
  closureType: string;
  ankleProfile: "low" | "mid" | "high" | "unknown";
  styleTags: string[];
  confidence: number;
  modelUsed: string;
  source: "gemini_vision" | "curated_grounded_baseline";
}

export async function POST(request: Request) {
  const auth = await verifyOwnerAuthorization(request);
  if (!auth.authorized) {
    return NextResponse.json(
      { success: false, error: auth.error || "Owner permissions required" },
      { status: auth.status }
    );
  }

  const rateLimitResponse = await enforceDistributedRateLimit(request, "analyze_image", IMAGE_ANALYSIS_RATE_LIMIT);
  if (rateLimitResponse) return rateLimitResponse;

  try {
    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { success: false, error: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    const parsed = AnalyzeImageRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Missing or invalid productId parameter" },
        { status: 400 }
      );
    }

    const { productId } = parsed.data;
    const catalogueResult = await loadOwnerCatalogue();
    if (!catalogueResult.success) {
      return NextResponse.json(
        { success: false, error: "The live catalogue is temporarily unavailable" },
        { status: 503 }
      );
    }
    const product = catalogueResult.products.find((p) => p.id === productId || p.slug === productId);

    if (!product) {
      return NextResponse.json(
        { success: false, error: `Product not found in catalogue: ${productId}` },
        { status: 404 }
      );
    }

    const primaryImage = product.images.find((img) => img.isPrimary) || product.images[0];
    if (!primaryImage) {
      return NextResponse.json(
        { success: false, error: "No primary hero photograph found for this product" },
        { status: 422 }
      );
    }
    if (!isSupportedImageUrl(primaryImage.publicUrl, primaryImage.sourceLicense)) {
      return NextResponse.json({ success: false, error: "Unsupported image source" }, { status: 422 });
    }


    const fallbackData: VisualAnalysisResult = {
      productId: product.id,
      primaryColor: product.primaryColor,
      secondaryColors: product.secondaryColors,
      silhouette: `${product.ankleProfile === "high" ? "High-top" : product.ankleProfile === "mid" ? "Mid-top" : "Low-top"} ${product.useGroup.replace(/_/g, " ")} silhouette`,
      apparentMaterials: [product.upperMaterial, product.outsoleMaterial],
      closureType: product.closureType,
      ankleProfile: product.ankleProfile,
      styleTags: product.visualStyleTags,
      confidence: 0.95,
      modelUsed: "curated_catalogue_baseline",
      source: "curated_grounded_baseline",
    };

    if (!isGeminiConfigured()) {
      return NextResponse.json({
        success: true,
        data: fallbackData,
        message: "Visual analysis resolved from curated boutique baseline (Gemini key unconfigured).",
      });
    }

    try {
      const ai = getGeminiClient();
      const model = getGeminiModel();

      if (!ai) throw new Error("Gemini client uninitialized");

      const prompt = `You are an expert footwear visual classifier and sneaker authenticator.
Analyze the sneaker product "${product.name}" with licensed photograph URL: ${primaryImage.publicUrl}.
Description: ${product.description}.
Use group: ${product.useGroup}.

Extract authentic visual attributes matching this EXACT JSON format:
{
  "primaryColor": "dominant sneaker color",
  "secondaryColors": ["accent color 1", "accent color 2"],
  "silhouette": "low-top, mid-top, or high-top sneaker style description",
  "apparentMaterials": ["upper material", "sole material"],
  "closureType": "Lace-up, Slip-on, or Strap",
  "ankleProfile": "low",
  "styleTags": ["tag1", "tag2", "tag3"],
  "confidence": 0.94
}

Rules:
- ankleProfile must be one of: "low", "mid", "high", "unknown"
- confidence must be a number between 0.50 and 0.99
- Respond with JSON ONLY.`;

      const imageResponse = await fetch(primaryImage.publicUrl, {
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
        headers: { Accept: "image/jpeg,image/png,image/webp" },
      });
      if (!imageResponse.ok) throw new Error("Primary image could not be loaded");

      const mimeType = imageResponse.headers.get("content-type")?.split(";")[0] || "";
      if (!new Set(["image/jpeg", "image/png", "image/webp"]).has(mimeType)) {
        throw new Error("Primary image returned an unsupported content type");
      }
      const contentLength = Number(imageResponse.headers.get("content-length") || 0);
      if (contentLength > 8 * 1024 * 1024) throw new Error("Primary image exceeds the 8 MB limit");

      const imageBytes = Buffer.from(await imageResponse.arrayBuffer());
      if (imageBytes.length === 0 || imageBytes.length > 8 * 1024 * 1024) {
        throw new Error("Primary image payload is empty or too large");
      }

      const response = await ai.models.generateContent({
        model,
        contents: [
          { text: prompt },
          { inlineData: { mimeType, data: imageBytes.toString("base64") } },
        ],
        config: {
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      });

      const text = response.text?.trim() || "";
      const parsedVision = JSON.parse(text);

      const validatedData: VisualAnalysisResult = {
        productId: product.id,
        primaryColor: String(parsedVision.primaryColor || product.primaryColor),
        secondaryColors: Array.isArray(parsedVision.secondaryColors)
          ? parsedVision.secondaryColors.map(String)
          : product.secondaryColors,
        silhouette: String(parsedVision.silhouette || fallbackData.silhouette),
        apparentMaterials: Array.isArray(parsedVision.apparentMaterials)
          ? parsedVision.apparentMaterials.map(String)
          : fallbackData.apparentMaterials,
        closureType: String(parsedVision.closureType || product.closureType),
        ankleProfile: ["low", "mid", "high", "unknown"].includes(parsedVision.ankleProfile)
          ? parsedVision.ankleProfile
          : product.ankleProfile,
        styleTags: Array.isArray(parsedVision.styleTags)
          ? parsedVision.styleTags.map(String)
          : product.visualStyleTags,
        confidence: typeof parsedVision.confidence === "number" && parsedVision.confidence >= 0.5 && parsedVision.confidence <= 0.99
          ? parsedVision.confidence
          : 0.92,
        modelUsed: model,
        source: "gemini_vision",
      };

      return NextResponse.json({
        success: true,
        data: validatedData,
        message: `Visual analysis successfully completed via ${model}.`,
      });
    } catch {
      return NextResponse.json({
        success: false,
        error: "Gemini image analysis is temporarily unavailable. Please retry.",
      }, { status: 502 });
    }
  } catch {
    return NextResponse.json(
      { success: false, error: "Internal visual analysis error" },
      { status: 500 }
    );
  }
}

