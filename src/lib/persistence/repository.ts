import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseServerClient } from "../supabase/client";
import type { Database, Json } from "../supabase/types";
import { resolveProductUuid } from "./product-mapper";
import { generateReportToken, hashToken } from "../reports/token-utils";
import type {
  CreateReportResult,
  FeedbackSubmissionInput,
  FeedbackSubmissionResult,
  PersistChatTurnInput,
  PersistChatTurnResult,
} from "./types";
import type { ChatMessageItem } from "@/features/chat/components/chat-data";
import type { ScoreComponents } from "@/lib/domain";
import type { Product } from "@/lib/domain/product";
import { loadActiveCatalogue } from "./catalogue-repository";
import { customerConstraintsSchema } from "../validation/schemas";

interface EvaluationSummaryRow {
  accuracy: number;
  hallucination_risk: number;
}

interface ConversationEvaluationRow {
  id: string;
  message_evaluations: EvaluationSummaryRow | EvaluationSummaryRow[] | null;
}

interface ReportClaimRow {
  product_id: string | null;
  claim_type: "catalogue_fact" | "visual_fact" | "constraint_match" | "subjective_opinion";
  field: string | null;
  claimed_value: Json | null;
  claim_text: string;
  critical: boolean;
  verdict: "supported" | "unsupported" | "contradicted";
  evidence_value: Json | null;
  weight: number;
  reason: string;
}

interface ReportEvaluationRow extends EvaluationSummaryRow {
  blocked: boolean;
  should_regenerate: boolean;
  components: Json;
  evaluator_model: string | null;
  prompt_version: string;
  decision: "display" | "regenerate" | "block";
  evaluation_claims: ReportClaimRow[];
}

interface ReportRecommendationRow {
  product_id: string;
  reason: string;
  matched_constraints: string[];
  tradeoffs: string[];
  rank_order: number;
}

interface ReportMessageRow {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  latency_ms: number | null;
  token_count: number | null;
  created_at: string;
  raw_constraints: Json | null;
  message_recommendations: ReportRecommendationRow[] | ReportRecommendationRow | null;
  message_evaluations: ReportEvaluationRow[] | ReportEvaluationRow | null;
}

export interface StoredReportData {
  token: string;
  tokenHash: string;
  conversationId: string;
  sessionId: string;
  createdAt: string;
  expiresAt: string | null;
  isRevoked: boolean;
  customerSummary: {
    intent: string;
    language: string;
    budget: string;
    size: string;
    activity: string;
  };
  messages: ChatMessageItem[];
  averageAccuracy: number;
  averageHallucinationRisk: number;
  feedback?: {
    rating: number;
    comment: string;
    submittedAt: string;
  };
}

async function persistChatTurnAtomically(
  input: PersistChatTurnInput,
  client: SupabaseClient<Database>
): Promise<PersistChatTurnResult> {
  const conversationId = input.conversationId || randomUUID();
  const assistantMessageId = randomUUID();
  const evaluationId = randomUUID();
  const decision = input.result.evaluation.blocked
    ? "block"
    : input.result.evaluation.shouldRegenerate
      ? "regenerate"
      : "display";

  const recommendations = input.result.recommendedProducts.flatMap((product, index) => {
    const productUuid = resolveProductUuid(product.id) || resolveProductUuid(product.slug);
    if (!productUuid) return [];
    const detail = input.result.draft.recommendations.find(
      (recommendation) => recommendation.productId === product.id || recommendation.productId === product.slug
    );
    return [{
      id: randomUUID(),
      product_id: productUuid,
      reason: detail?.reason || product.description,
      matched_constraints: detail?.matchedConstraints || [],
      tradeoffs: detail?.tradeoffs || [],
      rank_order: index + 1,
    }];
  });

  const claims = input.result.evaluation.claims.map((claim) => {
    const referencedProduct = input.result.candidates.find(
      (product) => product.id === claim.productId || product.slug === claim.productId
    );
    const productUuid = referencedProduct
      ? resolveProductUuid(referencedProduct.id) || resolveProductUuid(referencedProduct.slug)
      : null;

    return {
      id: randomUUID(),
      product_id: productUuid || "",
      claim_type: claim.type,
      field: claim.field || null,
      claimed_value: claim.value === undefined ? null : claim.value,
      claim_text: claim.text,
      critical: Boolean(claim.critical),
      verdict: claim.verdict,
      evidence_value: claim.evidenceValue === undefined ? null : claim.evidenceValue,
      weight: claim.weight ?? 1,
      reason: claim.reason || claim.text,
    };
  });

  const { error } = await client.rpc("persist_chat_turn", {
    p_conversation_id: conversationId,
    p_session_id: `sess_${conversationId.slice(0, 8)}`,
    p_title: input.userMessage.slice(0, 100),
    p_customer_language: /[\u0600-\u06FF]/.test(input.userMessage) ? "arabic" : "arabizi",
    p_user_message: {
      id: randomUUID(),
      content: input.userMessage,
      raw_constraints: input.constraints as unknown as Json,
    } as Json,
    p_assistant_message: {
      id: assistantMessageId,
      content: input.result.draft.responseText,
      latency_ms: input.result.latencyMs,
      token_count: input.result.tokenCount,
      is_flagged: Boolean(input.result.evaluation.blocked),
      flag_reason: input.result.evaluation.blocked ? "Blocked by evaluation risk gate" : null,
      model: input.result.evaluation.evaluatorModel || process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash",
      metadata: {
        isFallback: input.result.isFallback,
        providerErrorCode: input.result.generationErrorCode ?? null,
        candidateCount: input.result.candidates.length,
        noMatch: input.result.draft.noMatch,
        recommendedPrice: input.result.recommendedProducts[0]?.priceAmount ?? null,
        recommendedProductIds: input.result.recommendedProducts.map((product) => product.id).slice(0, 3),
        pendingAction: input.result.pendingAction ?? null,
        shareForReview: input.shareForReview === true,
        safetyVerdict: input.result.evaluation.safetyVerdict ?? null,
      },
    } as unknown as Json,
    p_recommendations: recommendations as unknown as Json,
    p_evaluation: {
      id: evaluationId,
      accuracy: input.result.evaluation.accuracy,
      hallucination_risk: input.result.evaluation.hallucinationRisk,
      blocked: input.result.evaluation.blocked,
      should_regenerate: input.result.evaluation.shouldRegenerate,
      components: input.result.evaluation.components as unknown as Json,
      evaluator_model: input.result.evaluation.evaluatorModel,
      prompt_version: input.result.evaluation.promptVersion,
      decision,
    } as unknown as Json,
    p_claims: claims as unknown as Json,
  });

  if (error) {
    console.error("Atomic chat persistence failed", error.code || "database_error");
    return {
      success: false,
      conversationId: input.conversationId ?? null,
      persistence: "enabled",
      persisted: false,
      error: "Failed to persist the complete chat turn",
    };
  }

  return { success: true, conversationId, persistence: "enabled", persisted: true };
}


export async function persistChatTurn(
  input: PersistChatTurnInput,
  clientOverride?: SupabaseClient<Database> | null
): Promise<PersistChatTurnResult> {
  const client = clientOverride !== undefined ? clientOverride : getSupabaseServerClient();

  if (!client) {
    return {
      success: true,
      conversationId: input.conversationId ?? null,
      persistence: "disabled",
      persisted: false,
    };
  }


  if (clientOverride === undefined) {
    return persistChatTurnAtomically(input, client);
  }

  try {
    let conversationId = input.conversationId;


    if (conversationId) {
      const { data: existingConv } = await client
        .from("conversations")
        .select("id")
        .eq("id", conversationId)
        .maybeSingle();

      if (!existingConv) {

        const { error: convErr } = await client.from("conversations").insert({
          id: conversationId,
          session_id: `sess_${conversationId.slice(0, 8)}`,
          title: input.userMessage.slice(0, 100),
          customer_language: /[\u0600-\u06FF]/.test(input.userMessage) ? "arabic" : "arabizi",
          status: "active",
          message_count: 0,
        });

        if (convErr) {
          throw new Error(`Failed to create conversation: ${convErr.message}`);
        }
      }
    } else {
      conversationId = randomUUID();
      const { error: convErr } = await client.from("conversations").insert({
        id: conversationId,
        session_id: `sess_${conversationId.slice(0, 8)}`,
        title: input.userMessage.slice(0, 100),
        customer_language: /[\u0600-\u06FF]/.test(input.userMessage) ? "arabic" : "arabizi",
        status: "active",
        message_count: 0,
      });

      if (convErr) {
        throw new Error(`Failed to create new conversation: ${convErr.message}`);
      }
    }


    const { error: userMsgErr } = await client.from("messages").insert({
      conversation_id: conversationId,
      role: "user",
      content: input.userMessage,
      raw_constraints: input.constraints as unknown as Json,
      is_flagged: false,
    });

    if (userMsgErr) {
      throw new Error(`Failed to persist user message: ${userMsgErr.message}`);
    }


    const assistantMessageId = randomUUID();
    const { error: asstMsgErr } = await client.from("messages").insert({
      id: assistantMessageId,
      conversation_id: conversationId,
      role: "assistant",
      content: input.result.draft.responseText,
      latency_ms: input.result.latencyMs,
      token_count: input.result.tokenCount,
      is_flagged: Boolean(input.result.evaluation.blocked),
      flag_reason: input.result.evaluation.blocked ? "Blocked by evaluation risk gate" : null,
      model: input.result.evaluation.evaluatorModel || process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash",
      metadata: {
        isFallback: input.result.isFallback,
        providerErrorCode: input.result.generationErrorCode ?? null,
        candidateCount: input.result.candidates.length,
        noMatch: input.result.draft.noMatch,
        recommendedPrice: input.result.recommendedProducts[0]?.priceAmount ?? null,
        recommendedProductIds: input.result.recommendedProducts.map((product) => product.id).slice(0, 3),
        pendingAction: input.result.pendingAction ?? null,
        shareForReview: input.shareForReview === true,
        safetyVerdict: input.result.evaluation.safetyVerdict ?? null,
      } as unknown as Json,
    });

    if (asstMsgErr) {
      throw new Error(`Failed to persist assistant message: ${asstMsgErr.message}`);
    }


    if (input.result.recommendedProducts && input.result.recommendedProducts.length > 0) {
      const recRows = input.result.recommendedProducts
        .map((product, idx) => {
          const productUuid = resolveProductUuid(product.id) || resolveProductUuid(product.slug);
          if (!productUuid) return null;

          const recDetail = input.result.draft.recommendations.find(
            (r) => r.productId === product.id || r.productId === product.slug
          );

          return {
            id: randomUUID(),
            message_id: assistantMessageId,
            product_id: productUuid,
            reason: recDetail?.reason || product.description,
            matched_constraints: recDetail?.matchedConstraints || [],
            tradeoffs: recDetail?.tradeoffs || [],
            rank_order: idx + 1,
          };
        })
        .filter(Boolean);

      if (recRows.length > 0) {
        const { error: recErr } = await client
          .from("message_recommendations")
          .insert(recRows as Database["public"]["Tables"]["message_recommendations"]["Insert"][]);

        if (recErr) {
          throw new Error(`Failed to persist message recommendations: ${recErr.message}`);
        }
      }
    }


    const evaluationId = randomUUID();
    const decision = input.result.evaluation.blocked
      ? "block"
      : input.result.evaluation.shouldRegenerate
      ? "regenerate"
      : "display";

    const { error: evalErr } = await client.from("message_evaluations").insert({
      id: evaluationId,
      message_id: assistantMessageId,
      accuracy: input.result.evaluation.accuracy,
      hallucination_risk: input.result.evaluation.hallucinationRisk,
      blocked: input.result.evaluation.blocked,
      should_regenerate: input.result.evaluation.shouldRegenerate,
      components: input.result.evaluation.components as unknown as Json,
      evaluator_model: input.result.evaluation.evaluatorModel,
      prompt_version: input.result.evaluation.promptVersion,
      decision,
    });

    if (evalErr) {
      throw new Error(`Failed to persist message evaluation: ${evalErr.message}`);
    } else if (input.result.evaluation.claims && input.result.evaluation.claims.length > 0) {

      const claimRows = input.result.evaluation.claims.map((c) => {
        const referencedProduct = input.result.candidates.find(
          (product) => product.id === c.productId || product.slug === c.productId
        );
        return {
          id: randomUUID(),
          evaluation_id: evaluationId,
          product_id: referencedProduct
            ? resolveProductUuid(referencedProduct.id) || resolveProductUuid(referencedProduct.slug)
            : null,
          claim_type: c.type,
          field: c.field || null,
          claimed_value: c.value !== undefined ? (c.value as Json) : null,
          claim_text: c.text,
          critical: Boolean(c.critical),
          verdict: c.verdict,
          evidence_value: c.evidenceValue !== undefined ? (c.evidenceValue as Json) : null,
          weight: c.weight ?? 1.0,
          reason: c.reason || c.text,
        };
      });

      const { error: claimsErr } = await client
        .from("evaluation_claims")
        .insert(claimRows as Database["public"]["Tables"]["evaluation_claims"]["Insert"][]);

      if (claimsErr) {
        throw new Error(`Failed to persist evaluation claims: ${claimsErr.message}`);
      }
    }


    const { data: rawEvalRows, error: evalRowsError } = await client
      .from("messages")
      .select("id, message_evaluations(accuracy, hallucination_risk)")
      .eq("conversation_id", conversationId)
      .eq("role", "assistant");
    if (evalRowsError) {
      throw new Error(`Failed to aggregate conversation evaluations: ${evalRowsError.message}`);
    }
    const evalRows = rawEvalRows as unknown as ConversationEvaluationRow[] | null;

    let totalAccuracy = 0;
    let totalRisk = 0;
    let evalCount = 0;

    if (evalRows) {
      for (const row of evalRows) {
        const evals = Array.isArray(row.message_evaluations)
          ? row.message_evaluations
          : row.message_evaluations
          ? [row.message_evaluations]
          : [];
        for (const ev of evals) {
          if (ev && typeof ev.accuracy === "number") {
            totalAccuracy += ev.accuracy;
            totalRisk += ev.hallucination_risk;
            evalCount++;
          }
        }
      }
    }

    const { count: msgCount, error: messageCountError } = await client
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("conversation_id", conversationId);
    if (messageCountError) {
      throw new Error(`Failed to count conversation messages: ${messageCountError.message}`);
    }

    const { error: conversationUpdateError } = await client
      .from("conversations")
      .update({
        message_count: msgCount || 2,
        average_accuracy: evalCount > 0 ? Math.round(totalAccuracy / evalCount) : input.result.evaluation.accuracy,
        average_hallucination_risk:
          evalCount > 0 ? Math.round(totalRisk / evalCount) : input.result.evaluation.hallucinationRisk,
        updated_at: new Date().toISOString(),
      })
      .eq("id", conversationId);
    if (conversationUpdateError) {
      throw new Error(`Failed to update conversation telemetry: ${conversationUpdateError.message}`);
    }

    return {
      success: true,
      conversationId,
      persistence: "enabled",
      persisted: true,
    };
  } catch (err) {
    console.error("persistChatTurn failed", err instanceof Error ? err.name : "unknown_error");
    return {
      success: false,
      conversationId: input.conversationId ?? null,
      persistence: "enabled",
      persisted: false,
      error: "Failed to persist the complete chat turn",
    };
  }
}


export async function createReportForConversation(
  conversationId: string,
  clientOverride?: SupabaseClient<Database> | null
): Promise<CreateReportResult> {
  const client = clientOverride !== undefined ? clientOverride : getSupabaseServerClient();

  if (!client) {
    return {
      success: false,
      error: "Report persistence is disabled because database storage is unconfigured.",
      persistence: "disabled",
    };
  }


  const { data: conv, error: convErr } = await client
    .from("conversations")
    .select("id, average_accuracy, average_hallucination_risk")
    .eq("id", conversationId)
    .maybeSingle();

  if (convErr || !conv) {
    return {
      success: false,
      error: "Conversation not found",
      persistence: "enabled",
    };
  }


  const token = generateReportToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();


  const { error: linkErr } = await client.from("report_links").insert({
    id: randomUUID(),
    conversation_id: conv.id,
    token_hash: tokenHash,
    is_revoked: false,
    expires_at: expiresAt,
  });

  if (linkErr) {
    console.error("Report link creation failed", linkErr.code || "database_error");
    return {
      success: false,
      error: "The report link could not be created.",
      persistence: "enabled",
    };
  }

  const { error: finishError } = await client
    .from("conversations")
    .update({ status: "completed", updated_at: new Date().toISOString() })
    .eq("id", conversationId);
  if (finishError) {
    return { success: false, error: "Could not finish conversation", persistence: "enabled" };
  }

  return {
    success: true,
    token,
    conversationId: conv.id,
    url: `/report/${token}`,
    averageAccuracy: conv.average_accuracy ?? 0,
    averageHallucinationRisk: conv.average_hallucination_risk ?? 0,
    persistence: "enabled",
  };
}


export async function getReportByToken(
  token: string,
  clientOverride?: SupabaseClient<Database> | null
): Promise<StoredReportData | null> {
  const client = clientOverride !== undefined ? clientOverride : getSupabaseServerClient();
  if (!client) {
    return null;
  }

  const tokenHash = hashToken(token);


  const { data: link, error: linkErr } = await client
    .from("report_links")
    .select("id, conversation_id, is_revoked, expires_at, created_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (linkErr || !link) {
    return null;
  }


  if (link.is_revoked) {
    return null;
  }

  if (link.expires_at && new Date(link.expires_at) < new Date()) {
    return null;
  }


  await client
    .from("report_links")
    .update({ last_accessed_at: new Date().toISOString() })
    .eq("id", link.id);


  const { data: conv, error: convErr } = await client
    .from("conversations")
    .select("*")
    .eq("id", link.conversation_id)
    .single();

  if (convErr || !conv) {
    return null;
  }


  const rawMsgRows: unknown[] = [];
  const messagePageSize = 500;
  for (let from = 0; ; from += messagePageSize) {
    const baseQuery = client
      .from("messages")
      .select(`
        id, role, content, latency_ms, token_count, created_at, raw_constraints,
        message_recommendations (
          product_id, reason, matched_constraints, tradeoffs, rank_order
        ),
        message_evaluations (
          accuracy, hallucination_risk, blocked, should_regenerate,
          components, evaluator_model, prompt_version, decision,
          evaluation_claims (
            product_id, claim_type, field, claimed_value, claim_text, critical,
            verdict, evidence_value, weight, reason
          )
        )
        `)
      .eq("conversation_id", conv.id)
      .order("created_at", { ascending: true })
      // Both messages of a turn share one transaction timestamp: user before assistant.
      .order("role", { ascending: false });

    const result = typeof (baseQuery as { range?: unknown }).range === "function"
      ? await (baseQuery as unknown as { range: (from: number, to: number) => Promise<{ data: unknown[] | null; error: { code?: string } | null }> }).range(from, from + messagePageSize - 1)
      : await (baseQuery as unknown as Promise<{ data: unknown[] | null; error: { code?: string } | null }>);

    if (result.error) {
      console.error("Report transcript load failed", result.error.code || "database_error");
      return null;
    }

    const pageRows = result.data || [];
    rawMsgRows.push(...pageRows);
    if (pageRows.length < messagePageSize) break;
  }
  const msgRows = rawMsgRows as unknown as ReportMessageRow[];

  const recommendationIds = new Set(
    (msgRows || []).flatMap((message) => {
      const recommendations = Array.isArray(message.message_recommendations)
        ? message.message_recommendations
        : message.message_recommendations
          ? [message.message_recommendations]
          : [];
      return recommendations.map((recommendation) => recommendation.product_id);
    })
  );

  const productMap = new Map<string, Product>();
  if (recommendationIds.size > 0) {
    const catalogueResult = await loadActiveCatalogue(client);
    if (!catalogueResult.success) {
      return null;
    }

    for (const product of catalogueResult.products) {
      productMap.set(product.id, product);
      productMap.set(product.slug, product);
    }
  }


  const userMsgs = (msgRows || []).filter((m) => m.role === "user");
  const lastUserText = userMsgs[userMsgs.length - 1]?.content || conv.title || "Sneaker recommendation inquiry";
  const savedConstraints = customerConstraintsSchema.safeParse(userMsgs[userMsgs.length - 1]?.raw_constraints);

  const customerSummary = {
    intent: userMsgs.map((message) => message.content).slice(-5).join(" → ") || lastUserText,
    language: conv.customer_language === "arabic" ? "Arabic Script" : "Lebanese Arabizi",
    budget: savedConstraints.success && savedConstraints.data.budgetMax !== null
      ? `$${savedConstraints.data.budgetMax} USD` : "Not specified",
    size: savedConstraints.success && savedConstraints.data.sizes.length
      ? `EU ${savedConstraints.data.sizes.join(", ")}` : "Not specified",
    activity: savedConstraints.success && savedConstraints.data.useGroups.length
      ? savedConstraints.data.useGroups.join(", ").replaceAll("_", " ") : "Not specified",
  };

  const formattedMessages: ChatMessageItem[] = (msgRows || []).map((m) => {
    const isAssistant = m.role === "assistant";
    const evals = Array.isArray(m.message_evaluations)
      ? m.message_evaluations[0]
      : m.message_evaluations;

    const recommendations = Array.isArray(m.message_recommendations)
      ? m.message_recommendations
      : m.message_recommendations
      ? [m.message_recommendations]
      : [];

    const recProducts = recommendations
      .sort((a, b) => a.rank_order - b.rank_order)
      .map((r) => productMap.get(r.product_id))
      .filter((product): product is Product => Boolean(product));

    const claims = evals?.evaluation_claims || [];
    const verifiedClaims = claims.map((c) => ({
      field: c.field || "general",
      claimText: c.claim_text,
      verdict: c.verdict as "supported" | "unsupported" | "contradicted",
    }));

    return {
      id: m.id,
      sender: isAssistant ? "assistant" : "customer",
      timestamp: new Date(m.created_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
      text: m.content,
      scriptDir: /[\u0600-\u06FF]/.test(m.content) ? "rtl" : "ltr",
      recommendedProducts: isAssistant && recProducts.length > 0 ? recProducts : undefined,
      whyThisFits: recommendations[0]?.reason,
      tradeoffs: recommendations[0]?.tradeoffs,
      verifiedClaims: isAssistant && verifiedClaims.length > 0 ? verifiedClaims : undefined,
      evaluation: evals
        ? {
            accuracy: evals.accuracy,
            hallucinationRisk: evals.hallucination_risk,
            blocked: evals.blocked,
            shouldRegenerate: evals.should_regenerate,
            promptVersion: evals.prompt_version,
            evaluatorModel: evals.evaluator_model,
            components: evals.components as unknown as ScoreComponents,
            claims: claims.map((claim, claimIndex) => ({
              id: `report_claim_${m.id}_${claimIndex}`,
              productId: claim.product_id || "general",
              type: claim.claim_type,
              field: claim.field as import("@/lib/domain").EvidenceField | null,
              value: claim.claimed_value,
              text: claim.claim_text,
              critical: claim.critical,
              verdict: claim.verdict,
              evidenceValue: claim.evidence_value,
              weight: claim.weight,
              reason: claim.reason,
            })),
          }
        : undefined,
    };
  });


  const { data: feedbackRow, error: feedbackError } = await client
    .from("feedback")
    .select("rating, comment, created_at")
    .eq("conversation_id", conv.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (feedbackError) {
    console.error("Report feedback load failed", feedbackError.code || "database_error");
  }

  return {
    token,
    tokenHash,
    conversationId: conv.id,
    sessionId: conv.session_id,
    createdAt: new Date(link.created_at).toLocaleString("en-US", { timeZone: "Asia/Beirut" }),
    expiresAt: link.expires_at,
    isRevoked: link.is_revoked,
    customerSummary,
    messages: formattedMessages,
    averageAccuracy: conv.average_accuracy ?? 0,
    averageHallucinationRisk: conv.average_hallucination_risk ?? 0,
    feedback: feedbackRow && feedbackRow.rating
      ? {
          rating: feedbackRow.rating,
          comment: feedbackRow.comment || "",
          submittedAt: new Date(feedbackRow.created_at).toLocaleString("en-US", { timeZone: "Asia/Beirut" }),
        }
      : undefined,
  };
}


export async function submitReportFeedback(
  input: FeedbackSubmissionInput,
  clientOverride?: SupabaseClient<Database> | null
): Promise<FeedbackSubmissionResult> {
  const { token, rating, comment } = input;

  if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { success: false, error: "Rating must be an integer between 1 and 5" };
  }

  const client = clientOverride !== undefined ? clientOverride : getSupabaseServerClient();
  if (!client) {
    return { success: false, error: "Persistence is disabled; Supabase is unconfigured" };
  }

  const tokenHash = hashToken(token);

  const { data: link, error: linkErr } = await client
    .from("report_links")
    .select("id, conversation_id, is_revoked, expires_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (linkErr || !link) {
    return { success: false, error: "Report link not found" };
  }

  if (link.is_revoked) {
    return { success: false, error: "Report link has been revoked" };
  }

  if (link.expires_at && new Date(link.expires_at) < new Date()) {
    return { success: false, error: "Report link has expired" };
  }

  const { error: fbErr } = await client.from("feedback").insert({
    id: randomUUID(),
    conversation_id: link.conversation_id,
    report_link_id: link.id,
    rating,
    comment: comment?.trim() || null,
  });

  if (fbErr) {
    console.error("Report feedback insert failed", fbErr.code || "database_error");
    return { success: false, error: "Feedback could not be saved." };
  }

  return { success: true };
}
