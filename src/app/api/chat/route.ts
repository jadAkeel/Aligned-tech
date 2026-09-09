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
import {
  createStageTimer,
  elapsedMs,
  nowMs,
} from "@/lib/pipeline/pipeline-telemetry";

const ChatRequestSchema = z
  .object({
    message: z.string().trim().min(1).max(800),
    conversationId: z.string().uuid("Invalid conversationId format: must be a valid UUID").optional(),
    capabilityToken: z.string().max(256).optional(),
    shareForReview: z.boolean().optional().default(false),
  })
  .strict();

export async function POST(request: Request) {
  const routeWallStart = Date.now();
  const routeMonoStart = nowMs();
  const routeStages = createStageTimer();
  routeStages.start("rateLimit");
  const rateLimitResponse = await enforceDistributedRateLimit(request, "chat", CHAT_RATE_LIMIT);
  routeStages.end("rateLimit");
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
    type ContextValue = Awaited<ReturnType<typeof loadConversationContext>>;
    const shouldLoadContext = Boolean(conversationId && isSupabaseConfigured());

    // Independent reads start together after auth/validation. Error mapping
    // priority is preserved: conversation-not-found (409) before catalogue (503).
    const contextPromise: Promise<{ context?: ContextValue; contextError?: true }> =
      shouldLoadContext
        ? (async () => {
            routeStages.start("context");
            try {
              const context = await loadConversationContext(conversationId as string);
              return { context };
            } catch {
              return { contextError: true as const };
            } finally {
              routeStages.end("context");
            }
          })()
        : (async () => {
            routeStages.record("context", 0);
            return {};
          })();

    const cataloguePromise = (async () => {
      routeStages.start("catalogue");
      try {
        return await loadActiveCatalogue();
      } finally {
        routeStages.end("catalogue");
      }
    })();

    const settingsPromise = (async () => {
      routeStages.start("settings");
      try {
        return await loadRuntimeAssistantSettings();
      } finally {
        routeStages.end("settings");
      }
    })();

    const [contextOutcome, catalogueResult, assistantSettings] = await Promise.all([
      contextPromise,
      cataloguePromise,
      settingsPromise,
    ]);

    if (contextOutcome.contextError) {
      return NextResponse.json({ success: false, error: "Conversation unavailable or already ended. Start a new chat." }, { status: 409 });
    }
    const context = contextOutcome.context;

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

    routeStages.start("pipeline");
    const result = await executeRecommendationPipeline(
      message,
      catalogueResult.products,
      assistantSettings,
      context
    );
    routeStages.end("pipeline");


    const firstRec = result.draft.recommendations[0];
    const verifiedClaims = result.evaluation.claims.map((c) => ({
      field: c.field || "general",
      claimText: c.text,
      verdict: c.verdict,
    }));


    routeStages.start("persistence");
    const persistenceResult = await persistChatTurn({
      conversationId,
      shareForReview,
      userMessage: message,
      constraints: result.constraints,
      result,
    });
    routeStages.end("persistence");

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

    const routeLatencyMs = Date.now() - routeWallStart;
    const routeStageTimings = routeStages.timings();
    void elapsedMs(routeMonoStart, nowMs());
    console.info(
      JSON.stringify({
        event: "chat_route_telemetry",
        routeLatencyMs,
        pipelineLatencyMs: result.latencyMs,
        stages: routeStageTimings,
        catalogueSource: catalogueResult.source,
        settingsSource: assistantSettings.source,
        persistence: persistenceResult.persistence,
        persisted: persistenceResult.persisted,
        status: 200,
        semanticExecuted: result.semanticExecuted ?? false,
        mainAttempts: result.mainAttempts ?? 0,
        regenerated: result.regenerated ?? false,
        fastPathUsed: result.fastPath?.used ?? false,
        fastPathReason: result.fastPath?.reason ?? null,
        resolutionKind: result.resolutionKind ?? null,
        resolutionConfidence: result.resolutionConfidence ?? null,
        correctionDetected: result.correctionDetected ?? false,
        stalePrevented: result.stalePrevented ?? false,
        mergeSource: result.mergeSource ?? null,
        clarificationAttempts: result.constraints.clarificationAttempts ?? 0,
        providerCode: result.generationErrorCode || result.understandingErrorCode || null,
      }),
    );

    return NextResponse.json({
      success: true,
      data: responseMessage,
      meta: {
        latencyMs: result.latencyMs,
        routeLatencyMs,
        stages: routeStageTimings,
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
        semanticExecuted: result.semanticExecuted ?? false,
        semanticSkipReason: result.semanticSkipReason ?? null,
        mainAttempts: result.mainAttempts ?? 0,
        regenerated: result.regenerated ?? false,
        fastPathUsed: result.fastPath?.used ?? false,
        fastPathReason: result.fastPath?.reason ?? null,
        resolutionKind: result.resolutionKind ?? null,
        correctionDetected: result.correctionDetected ?? false,
        stalePrevented: result.stalePrevented ?? false,
        mergeSource: result.mergeSource ?? null,
        clarificationAttempts: result.constraints.clarificationAttempts ?? 0,
        outputChars: result.outputChars ?? 0,
        effectiveMaxOutputTokens: result.effectiveMaxOutputTokens ?? null,
        pipelineStages: result.stages ?? {},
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
