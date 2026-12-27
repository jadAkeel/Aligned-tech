import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/client";
import type {
  DashboardConversation,
  DashboardOverviewMetrics,
} from "@/features/dashboard/dashboard-data";
import { loadActiveCatalogue } from "@/lib/persistence/catalogue-repository";
import type { ChatMessageItem } from "@/features/chat/components/chat-data";
import type { Product } from "@/lib/domain/product";
import type { EvidenceField } from "@/lib/domain";
import type { ScoreComponents } from "@/lib/domain/evaluation";
import { verifyOwnerAuthorization } from "@/lib/auth/server-auth";
import { enforceDistributedRateLimit, DASHBOARD_RATE_LIMIT } from "@/lib/security/rate-limiter";

export const dynamic = "force-dynamic";

interface DbConversationRow {
  id: string;
  session_id: string;
  title: string | null;
  customer_language: string;
  status: string;
  created_at: string;
  message_count: number;
  average_accuracy: number | null;
  average_hallucination_risk: number | null;
}

interface DbFlaggedMessageRow {
  conversation_id: string;
}

const CONVERSATION_COLUMNS = "id, session_id, title, customer_language, status, created_at, message_count, average_accuracy, average_hallucination_risk";

function emptyOverview(): DashboardOverviewMetrics {
  return {
    conversationCount: 0,
    scoredConversationCount: 0,
    averageAccuracy: null,
    averageHallucinationRisk: null,
    flaggedAnswerCount: 0,
    activeProductCount: 0,
  };
}

function conversationStatus(
  status: string,
  flagCount: number
): DashboardConversation["status"] {
  if (flagCount > 0) return "flagged";
  if (status === "completed" || status === "archived") return status;
  return "active";
}

function readOverview(value: unknown): DashboardOverviewMetrics | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const count = (key: keyof DashboardOverviewMetrics) =>
    typeof raw[key] === "number" && Number.isFinite(raw[key]) ? raw[key] as number : null;
  const nullableScore = (key: "averageAccuracy" | "averageHallucinationRisk") =>
    raw[key] === null ? null : count(key);

  const conversationCount = count("conversationCount");
  const scoredConversationCount = count("scoredConversationCount");
  const flaggedAnswerCount = count("flaggedAnswerCount");
  const activeProductCount = count("activeProductCount");
  const averageAccuracy = nullableScore("averageAccuracy");
  const averageHallucinationRisk = nullableScore("averageHallucinationRisk");

  if (
    conversationCount === null ||
    scoredConversationCount === null ||
    flaggedAnswerCount === null ||
    activeProductCount === null ||
    (averageAccuracy === null && raw.averageAccuracy !== null) ||
    (averageHallucinationRisk === null && raw.averageHallucinationRisk !== null)
  ) return null;

  return {
    conversationCount,
    scoredConversationCount,
    averageAccuracy,
    averageHallucinationRisk,
    flaggedAnswerCount,
    activeProductCount,
  };
}

async function loadOverviewMetrics(
  client: NonNullable<ReturnType<typeof getSupabaseServerClient>>,
  reviewerOnly: boolean
): Promise<DashboardOverviewMetrics | null> {
  const { data, error } = await client.rpc("get_dashboard_overview", {
    p_reviewer_only: reviewerOnly,
  });
  const overview = !error ? readOverview(data) : null;
  if (overview) return overview;

  // Keep metrics correct while a newly deployed app is waiting for its database
  // migration. This fallback reads scalar columns and counts only—never transcripts.
  const rows: Array<Pick<DbConversationRow,
    "id" | "message_count" | "average_accuracy" | "average_hallucination_risk"
  >> = [];
  const pageSize = 1_000;
  for (let from = 0; ; from += pageSize) {
    let query = client
      .from("conversations")
      .select("id, message_count, average_accuracy, average_hallucination_risk")
      .order("created_at", { ascending: false });
    if (reviewerOnly) query = query.eq("reviewer_visible", true);
    const result = await query.range(from, from + pageSize - 1);
    if (result.error) {
      console.error("Dashboard overview fallback failed", result.error.message);
      return null;
    }
    const pageRows = result.data || [];
    rows.push(...pageRows);
    if (pageRows.length < pageSize) break;
  }

  const conversationIds = rows.map((row) => row.id);
  let flaggedAnswerCount = 0;
  for (let from = 0; from < conversationIds.length; from += 250) {
    const ids = conversationIds.slice(from, from + 250);
    const result = await client
      .from("messages")
      .select("id", { count: "exact", head: true })
      .in("conversation_id", ids)
      .eq("role", "assistant")
      .eq("is_flagged", true);
    if (result.error) {
      console.error("Dashboard flagged-answer count failed", result.error.message);
      return null;
    }
    flaggedAnswerCount += result.count || 0;
  }

  const activeProductsResult = await client
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("status", "active");
  if (activeProductsResult.error) {
    console.error("Dashboard active-product count failed", activeProductsResult.error.message);
    return null;
  }

  const scoredRows = rows.filter((row) =>
    row.message_count > 0 && row.average_accuracy !== null
  );
  const average = (
    values: number[]
  ): number | null => values.length > 0
    ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
    : null;

  return {
    conversationCount: rows.length,
    scoredConversationCount: scoredRows.length,
    averageAccuracy: average(rows
      .filter((row) => row.message_count > 0 && row.average_accuracy !== null)
      .map((row) => row.average_accuracy as number)),
    averageHallucinationRisk: average(rows
      .filter((row) => row.message_count > 0 && row.average_hallucination_risk !== null)
      .map((row) => row.average_hallucination_risk as number)),
    flaggedAnswerCount,
    activeProductCount: activeProductsResult.count || 0,
  };
}

interface DbMessageRow {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  latency_ms: number | null;
  token_count: number | null;
  is_flagged: boolean;
  created_at: string;
  message_recommendations?: Array<{
    product_id: string;
    reason: string;
    tradeoffs: string[];
    rank_order: number;
  }>;
  message_evaluations?: {
    accuracy: number;
    hallucination_risk: number;
    blocked: boolean;
    should_regenerate: boolean;
    evaluator_model: string | null;
    prompt_version: string;
    components: unknown;
    evaluation_claims?: Array<{
      product_id: string | null;
      claim_type: string;
      field: string | null;
      claimed_value: unknown;
      claim_text: string;
      critical: boolean;
      verdict: "supported" | "unsupported" | "contradicted";
      evidence_value: unknown;
      weight: number;
      reason: string;
    }>;
  } | Array<{
    accuracy: number;
    hallucination_risk: number;
    blocked: boolean;
    should_regenerate: boolean;
    evaluator_model: string | null;
    prompt_version: string;
    components: unknown;
    evaluation_claims?: Array<{
      product_id: string | null;
      claim_type: string;
      field: string | null;
      claimed_value: unknown;
      claim_text: string;
      critical: boolean;
      verdict: "supported" | "unsupported" | "contradicted";
      evidence_value: unknown;
      weight: number;
      reason: string;
    }>;
  }>;
}

const EMPTY_SCORE_COMPONENTS: ScoreComponents = {
  grounding: 0,
  constraintFit: 0,
  completeness: 0,
  unsupportedRatio: 0,
  contradictionRatio: 0,
  criticalPenalty: 0,
};

function readScoreComponents(value: unknown): ScoreComponents {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return EMPTY_SCORE_COMPONENTS;
  }

  const raw = value as Record<string, unknown>;
  const number = (key: keyof ScoreComponents) =>
    typeof raw[key] === "number" && Number.isFinite(raw[key])
      ? raw[key] as number
      : EMPTY_SCORE_COMPONENTS[key];

  return {
    grounding: number("grounding"),
    constraintFit: number("constraintFit"),
    completeness: number("completeness"),
    unsupportedRatio: number("unsupportedRatio"),
    contradictionRatio: number("contradictionRatio"),
    criticalPenalty: number("criticalPenalty") === 1 ? 1 : 0,
  };
}
export async function GET(request?: Request) {
  if (request) {
    const rateLimitResponse = await enforceDistributedRateLimit(
      request,
      "dashboard_conversations",
      DASHBOARD_RATE_LIMIT
    );
    if (rateLimitResponse) return rateLimitResponse;
  }


  const auth = await verifyOwnerAuthorization(request);
  if (!auth.authorized) {
    return NextResponse.json(
      { success: false, error: auth.error || "Owner authentication required." },
      { status: auth.status, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const client = getSupabaseServerClient();

  if (!client) {
    return NextResponse.json({
      success: true,
      source: "fallback",
      privacyMode: "owner",
      isOwner: true,
      conversations: [],
      overview: emptyOverview(),
      pagination: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 1,
      },
    });
  }

  try {

    let page = 1;
    let limit = 20;
    let summaryOnly = false;
    let conversationId: string | null = null;
    if (request) {
      try {
        const url = new URL(request.url);
        const pageParam = parseInt(url.searchParams.get("page") || "1", 10);
        const limitParam = parseInt(url.searchParams.get("limit") || "20", 10);
        if (Number.isFinite(pageParam) && pageParam > 0) page = pageParam;
        if (Number.isFinite(limitParam) && limitParam > 0) limit = Math.min(limitParam, 50);
        summaryOnly = url.searchParams.get("summary") === "true";
        conversationId = url.searchParams.get("conversationId")?.trim() || null;
      } catch {

      }
    }
    const offset = (page - 1) * limit;

    if (conversationId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(conversationId)) {
      return NextResponse.json({ success: false, error: "Invalid conversation identifier." }, { status: 400 });
    }

    let conversationQuery = client
      .from("conversations")
      .select(CONVERSATION_COLUMNS, { count: "exact" })
      .order("created_at", { ascending: false });
    if (conversationId) {
      conversationQuery = conversationQuery.eq("id", conversationId);
    }
    const queryOffset = conversationId ? 0 : offset;
    const queryLimit = conversationId ? 1 : limit;
    const { data: convRows, error: convErr, count } = await conversationQuery.range(
      queryOffset,
      queryOffset + queryLimit - 1
    );

    const totalCount = count ?? (convRows ? convRows.length : 0);
    const totalPages = Math.max(1, Math.ceil(totalCount / limit));

    if (convErr) {
      console.error("Dashboard conversations list failed", convErr.message);
      return NextResponse.json({
        success: false,
        source: "supabase",
        error: "Live dashboard data is temporarily unavailable.",
      }, { status: 502 });
    }

    if (!convRows || convRows.length === 0) {
      return NextResponse.json({
        success: true,
        source: "supabase",
        isOwner: true,
        privacyMode: "owner",
        conversations: [],
        overview: summaryOnly ? await loadOverviewMetrics(client, false) : undefined,
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages,
        },
      });
    }

    if (summaryOnly) {
      const conversationIds = convRows.map((conversation) => conversation.id);
      const { data: flaggedRows, error: flaggedError } = await client
        .from("messages")
        .select("conversation_id")
        .in("conversation_id", conversationIds)
        .eq("role", "assistant")
        .eq("is_flagged", true);
      if (flaggedError) {
        console.error("Dashboard summary flags query failed", flaggedError.message);
        return NextResponse.json({
          success: false,
          source: "supabase",
          error: "Conversation summaries could not be loaded.",
        }, { status: 502 });
      }
      const flagsByConversation = new Map<string, number>();
      for (const message of (flaggedRows || []) as DbFlaggedMessageRow[]) {
        flagsByConversation.set(
          message.conversation_id,
          (flagsByConversation.get(message.conversation_id) || 0) + 1
        );
      }
      const summaries: DashboardConversation[] = (convRows as DbConversationRow[]).map((conv) => ({
        id: conv.id,
        sessionId: conv.session_id,
        title: conv.title || "Sneaker recommendation inquiry",
        customerLanguage: (conv.customer_language as DashboardConversation["customerLanguage"]) || "arabizi",
        status: conversationStatus(conv.status, flagsByConversation.get(conv.id) || 0),
        createdAt: new Date(conv.created_at).toLocaleString([], {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        messageCount: conv.message_count,
        averageAccuracy: conv.average_accuracy ?? 0,
        averageHallucinationRisk: conv.average_hallucination_risk ?? 0,
        flagCount: flagsByConversation.get(conv.id) || 0,
        messages: [],
      }));
      return NextResponse.json({
        success: true,
        source: "supabase",
        isOwner: true,
        privacyMode: "owner",
        conversations: summaries,
        overview: await loadOverviewMetrics(client, false),
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages,
        },
      });
    }


    const catalogueRes = await loadActiveCatalogue(client);
    const productMap = new Map<string, Product>();
    if (catalogueRes.success) {
      for (const p of catalogueRes.products) {
        productMap.set(p.id, p);
        productMap.set(p.slug, p);
      }
    }


    const convIds = convRows.map((c) => c.id);
    const msgRows: unknown[] = [];
    let msgErr: { message: string } | null = null;
    const messagePageSize = 500;
    for (let from = 0; ; from += messagePageSize) {
      const baseQuery = client
        .from("messages")
        .select(`
          id, conversation_id, role, content, latency_ms, token_count, is_flagged, created_at,
          message_recommendations (product_id, reason, tradeoffs, rank_order),
          message_evaluations (
            accuracy, hallucination_risk, blocked, should_regenerate, evaluator_model, prompt_version, components,
            evaluation_claims (
              product_id, claim_type, field, claimed_value, claim_text, critical,
              verdict, evidence_value, weight, reason
            )
          )
        `)
        .in("conversation_id", convIds)
        .order("created_at", { ascending: true })
        // Both messages of a turn share one transaction timestamp: user before assistant.
        .order("role", { ascending: false });

      const hasRange = typeof (baseQuery as unknown as { range?: unknown }).range === "function";
      const result = hasRange
        ? await (baseQuery as unknown as { range: (f: number, t: number) => Promise<{ data: unknown[] | null; error: { message: string } | null }> }).range(from, from + messagePageSize - 1)
        : await (baseQuery as unknown as Promise<{ data: unknown[] | null; error: { message: string } | null }>);

      if (result.error) {
        msgErr = result.error;
        break;
      }
      const pageRows = result.data || [];
      msgRows.push(...pageRows);
      if (!hasRange || pageRows.length < messagePageSize) break;
    }

    if (msgErr) {
      return NextResponse.json({
        success: false,
        source: "supabase",
        error: "Persisted conversation messages could not be loaded.",
      }, { status: 502 });
    }


    const messagesByConv = new Map<string, DbMessageRow[]>();
    for (const msg of msgRows as (DbMessageRow & { conversation_id: string })[]) {
      const list = messagesByConv.get(msg.conversation_id) || [];
      list.push(msg);
      messagesByConv.set(msg.conversation_id, list);
    }


    const formattedConversations: DashboardConversation[] = (convRows as DbConversationRow[]).map((conv) => {
      const msgs = messagesByConv.get(conv.id) || [];
      const flagCount = msgs.filter((message) => message.is_flagged).length;

      const formattedMsgs: ChatMessageItem[] = msgs.map((m) => {
        const isAssistant = m.role === "assistant";
        const evalItem = Array.isArray(m.message_evaluations)
          ? m.message_evaluations[0]
          : m.message_evaluations;
        const recs = Array.isArray(m.message_recommendations) ? m.message_recommendations : [];

        const recommendedProducts = recs
          .map((r) => productMap.get(r.product_id))
          .filter((p): p is Product => Boolean(p));

        const verifiedClaims = evalItem?.evaluation_claims?.map((c) => ({
          field: c.field || "general",
          claimText: c.claim_text,
          verdict: c.verdict,
        })) || [];

        return {
          id: m.id,
          sender: m.role === "user" ? "customer" : "assistant",
          timestamp: new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          text: m.content,
          scriptDir: /[\u0600-\u06FF]/.test(m.content) ? "rtl" : "ltr",
          recommendedProducts: isAssistant && recommendedProducts.length > 0 ? recommendedProducts : undefined,
          whyThisFits: recs[0]?.reason,
          tradeoffs: recs[0]?.tradeoffs,
          verifiedClaims: verifiedClaims.length > 0 ? verifiedClaims : undefined,
          evaluation: evalItem
            ? {
                accuracy: evalItem.accuracy,
                hallucinationRisk: evalItem.hallucination_risk,
                blocked: evalItem.blocked,
                shouldRegenerate: evalItem.should_regenerate,
                promptVersion: evalItem.prompt_version,
                evaluatorModel: evalItem.evaluator_model || null,
                components: readScoreComponents(evalItem.components),
                claims: (evalItem.evaluation_claims || []).map((c, claimIdx) => ({
                  id: `claim_${conv.id}_${claimIdx}`,
                  type: c.claim_type as "catalogue_fact" | "visual_fact" | "constraint_match" | "subjective_opinion",
                  productId: c.product_id || "general",
                  field: (c.field as EvidenceField | null) || null,
                  text: c.claim_text,
                  value: c.claimed_value,
                  critical: c.critical,
                  verdict: c.verdict,
                  evidenceValue: c.evidence_value,
                  weight: c.weight,
                  reason: c.reason,
                })),
              }
            : undefined,
        };
      });

      return {
        id: conv.id,
        sessionId: conv.session_id,
        title: conv.title || "Sneaker recommendation inquiry",
        customerLanguage: (conv.customer_language as "arabizi" | "arabic" | "english" | "mixed") || "arabizi",
        status: conversationStatus(conv.status, flagCount),
        createdAt: new Date(conv.created_at).toLocaleString([], {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        messageCount: conv.message_count,
        averageAccuracy: conv.average_accuracy ?? 0,
        averageHallucinationRisk: conv.average_hallucination_risk ?? 0,
        flagCount,
        messages: formattedMsgs,
      };
    });

    return NextResponse.json({
      success: true,
      source: "supabase",
      isOwner: true,
      privacyMode: "owner",
      conversations: formattedConversations,
      pagination: {
        page,
        limit,
        total: totalCount,
        totalPages,
      },
    });
  } catch (err) {
    console.error("Dashboard conversations query failed", err instanceof Error ? err.name : "unknown_error");
    return NextResponse.json({
      success: false,
      source: "supabase",
      error: "Live dashboard data is temporarily unavailable.",
    }, { status: 500 });
  }
}
