import { NextResponse } from "next/server";
import { z } from "zod";
import { executeRecommendationPipeline } from "@/lib/pipeline/recommendation-engine";
import type { ChatMessageItem } from "@/features/chat/components/chat-data";
import { persistChatTurn } from "@/lib/persistence/repository";
import { loadActiveCatalogue } from "@/lib/persistence/catalogue-repository";
import { loadRuntimeAssistantSettings } from "@/lib/persistence/assistant-settings-repository";
import { enforceDistributedRateLimit, CHAT_RATE_LIMIT } from "@/lib/security/rate-limiter";
import { issueReportCapability, verifyReportCapability } from "@/lib/reports/report-capability";
import { loadConversationContext } from "@/lib/persistence/conversation-context";
import { isSupabaseConfigured } from "@/lib/supabase/client";

const ChatRequestSchema = z
  .object({
    message: z.string().trim().min(1).max(800),
    conversationId: z.string().uuid("Invalid conversationId format: must be a valid UUID").optional(),
    capabilityToken: z.string().max(256).optional(),
    shareForReview: z.boolean().optional().default(false),
  })
  .strict();

export async function POST(request: Request) {
  const rateLimitResponse = await enforceDistributedRateLimit(request, "chat", CHAT_RATE_LIMIT);
  if (rateLimitResponse) return rateLimitResponse;

  try {
    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { success: false, error: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    const parsedBody = ChatRequestSchema.safeParse(rawBody);

    if (!parsedBody.success) {
      const issue = parsedBody.error.issues[0];
      return NextResponse.json(
        {
          success: false,
          error: issue?.message || "Invalid chat request parameters",
        },
        { status: 400 }
      );
    }

    const { message, conversationId, capabilityToken, shareForReview } = parsedBody.data;
    if (conversationId && isSupabaseConfigured() && !verifyReportCapability(capabilityToken, conversationId)) {
      return NextResponse.json({ success: false, code: "CONVERSATION_ACCESS_DENIED",
        error: "This chat requires its original access token. Start a new chat if it has expired." }, { status: 403 });
    }
    let context: Awaited<ReturnType<typeof loadConversationContext>> | undefined;
    if (conversationId && isSupabaseConfigured()) {
      try { context = await loadConversationContext(conversationId); }
      catch { return NextResponse.json({ success: false, error: "Conversation unavailable or already ended. Start a new chat." }, { status: 409 }); }
    }


    const [catalogueResult, assistantSettings] = await Promise.all([
      loadActiveCatalogue(),
      loadRuntimeAssistantSettings(),
    ]);
    if (!catalogueResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: catalogueResult.error || "Product catalogue is currently unavailable",
          meta: {
            catalogueSource: catalogueResult.source,
          },
        },
        { status: 503 }
      );
    }

    const result = await executeRecommendationPipeline(
      message,
      catalogueResult.products,
      assistantSettings,
      context
    );


    const firstRec = result.draft.recommendations[0];
    const verifiedClaims = result.evaluation.claims.map((c) => ({
      field: c.field || "general",
      claimText: c.text,
      verdict: c.verdict,
    }));


    const persistenceResult = await persistChatTurn({
      conversationId,
      shareForReview,
      userMessage: message,
      constraints: result.constraints,
      result,
    });

    if (persistenceResult.persistence === "enabled" && !persistenceResult.persisted) {
      return NextResponse.json(
        {
          success: false,
          error: "The recommendation was generated but could not be saved safely. Please retry.",
          code: "PERSISTENCE_UNAVAILABLE",
        },
        { status: 503 }
      );
    }

    const effectiveConversationId = persistenceResult.conversationId || conversationId || null;
    const reportCapabilityToken = effectiveConversationId
      ? issueReportCapability(effectiveConversationId)
      : null;

    const responseMessage: ChatMessageItem & {
      conversationId?: string | null;
      reportCapabilityToken?: string | null;
    } = {
      id: `msg_asst_${Date.now()}`,
      sender: "assistant",
      timestamp: "Just now",
      text: result.draft.responseText,
      scriptDir: /[\u0600-\u06FF]/.test(result.draft.responseText) ? "rtl" : "ltr",
      recommendedProducts: result.recommendedProducts,
      whyThisFits: firstRec?.reason,
      tradeoffs: firstRec?.tradeoffs,
      verifiedClaims,
      evaluation: result.evaluation,
      isNoMatch: result.draft.noMatch,
      refinements: result.suggestedReplies,
      conversationId: effectiveConversationId,
      reportCapabilityToken,
    };

    return NextResponse.json({
      success: true,
      data: responseMessage,
      meta: {
        latencyMs: result.latencyMs,
        tokenCount: result.tokenCount,
        isFallback: result.isFallback,
        candidateCount: result.candidates.length,
        conversationId: effectiveConversationId,
        reportCapabilityToken,
        persistence: persistenceResult.persistence,
        persisted: persistenceResult.persisted,
        catalogueSource: catalogueResult.source,
        settingsSource: assistantSettings.source,
        providerStatus: result.generationError || result.understandingErrorCode ? "degraded" : "available",
        providerWarning: result.generationError || (result.understandingErrorCode
          ? "Semantic intent understanding was unavailable; deterministic clarification was used."
          : null),
        providerCode: result.generationErrorCode || result.understandingErrorCode,
        understandingStatus: result.constraints.understanding?.semanticStatus ?? "not_needed",
        understandingProviderCode: result.understandingErrorCode,
      },
    });
  } catch (error) {
    console.error("Chat route failed", error instanceof Error ? error.name : "unknown_error");
    return NextResponse.json(
      { success: false, error: "Internal concierge pipeline error" },
      { status: 500 }
    );
  }
}
