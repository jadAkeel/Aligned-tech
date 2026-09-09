BEGIN;

CREATE OR REPLACE FUNCTION public.get_dashboard_overview(p_reviewer_only BOOLEAN)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH visible_conversations AS (
    SELECT id, message_count, average_accuracy, average_hallucination_risk
    FROM public.conversations
    WHERE NOT p_reviewer_only OR reviewer_visible = true
  )
  SELECT jsonb_build_object(
    'conversationCount', COUNT(*),
    'scoredConversationCount', COUNT(*) FILTER (
      WHERE message_count > 0 AND average_accuracy IS NOT NULL
    ),
    'averageAccuracy', ROUND(AVG(average_accuracy) FILTER (
      WHERE message_count > 0 AND average_accuracy IS NOT NULL
    )),
    'averageHallucinationRisk', ROUND(AVG(average_hallucination_risk) FILTER (
      WHERE message_count > 0 AND average_hallucination_risk IS NOT NULL
    )),
    'flaggedAnswerCount', (
      SELECT COUNT(*)
      FROM public.messages AS message
      JOIN visible_conversations AS conversation
        ON conversation.id = message.conversation_id
      WHERE message.role = 'assistant' AND message.is_flagged = true
    ),
    'activeProductCount', (
      SELECT COUNT(*) FROM public.products WHERE status = 'active'
    )
  )
  FROM visible_conversations;
$$;

REVOKE ALL ON FUNCTION public.get_dashboard_overview(BOOLEAN)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_dashboard_overview(BOOLEAN) TO service_role;

COMMIT;
