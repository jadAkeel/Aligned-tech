import { getSupabaseServerClient } from "../supabase/client";
import {
  customerConstraintsSchema,
  pendingConversationActionSchema,
} from "../validation/schemas";
import type { CustomerConstraints, PendingConversationAction } from "../domain";

export async function loadConversationContext(conversationId: string): Promise<{
  constraints: CustomerConstraints | null;
  previousRecommendationPrice: number | null;
  previousRecommendationProductIds: string[];
  recentMessages: Array<{ role: "user" | "assistant"; content: string }>;
  pendingAction: PendingConversationAction | null;
}> {
  const client = getSupabaseServerClient();
  if (!client) throw new Error("Conversation storage unavailable");
  const { data: conversation, error: conversationError } = await client.from("conversations")
    .select("id, status").eq("id", conversationId).maybeSingle();
  if (conversationError || !conversation) throw new Error("Conversation unavailable");
  if (conversation.status !== "active") throw new Error("This conversation has ended. Start a new chat.");
  const { data: recentRows, error } = await client.from("messages")
    .select("role, content, raw_constraints, metadata")
    .eq("conversation_id", conversationId)
    .in("role", ["user", "assistant"])
    .order("created_at", { ascending: false })
    // Both messages of a turn share one transaction timestamp: newest-first puts assistant first.
    .order("role", { ascending: true })
    .limit(8);
  if (error) throw new Error("Conversation context unavailable");
  const rows = recentRows ?? [];
  const latestUser = rows.find((row) => row.role === "user");
  const latestAssistant = rows.find((row) => row.role === "assistant");
  const parsed = customerConstraintsSchema.safeParse(latestUser?.raw_constraints);
  const metadata = latestAssistant?.metadata;
  const price = metadata && typeof metadata === "object" && !Array.isArray(metadata)
    ? metadata.recommendedPrice : null;
  const productIds = metadata && typeof metadata === "object" && !Array.isArray(metadata)
    && Array.isArray(metadata.recommendedProductIds)
    ? metadata.recommendedProductIds
      .filter((value): value is string => typeof value === "string")
      .slice(0, 3)
    : [];
  const pendingActionResult = metadata && typeof metadata === "object" && !Array.isArray(metadata)
    ? pendingConversationActionSchema.safeParse(metadata.pendingAction)
    : null;
  return {
    constraints: parsed.success ? parsed.data : null,
    previousRecommendationPrice: typeof price === "number" ? price : null,
    previousRecommendationProductIds: productIds,
    pendingAction: pendingActionResult?.success ? pendingActionResult.data : null,
    recentMessages: rows.slice().reverse().map((row) => ({
      role: row.role as "user" | "assistant",
      content: String(row.content).slice(0, 800),
    })),
  };
}
