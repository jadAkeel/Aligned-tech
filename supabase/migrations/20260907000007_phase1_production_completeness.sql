
BEGIN;

ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS model TEXT;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS metadata JSONB;

CREATE INDEX IF NOT EXISTS idx_messages_model
    ON public.messages (model)
    WHERE model IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_report_links_token_hash_active
    ON public.report_links (token_hash)
    WHERE is_revoked = false;

CREATE INDEX IF NOT EXISTS idx_feedback_report_link_id
    ON public.feedback (report_link_id);

CREATE TABLE IF NOT EXISTS public.api_rate_limits (
    key_hash TEXT PRIMARY KEY,
    window_started_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    request_count INTEGER NOT NULL CHECK (request_count >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.api_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL PRIVILEGES ON TABLE public.api_rate_limits TO service_role;

CREATE INDEX IF NOT EXISTS idx_api_rate_limits_expires_at
    ON public.api_rate_limits (expires_at);

CREATE OR REPLACE FUNCTION public.consume_api_rate_limit(
    p_key_hash TEXT,
    p_limit INTEGER,
    p_window_ms INTEGER
)
RETURNS TABLE (allowed BOOLEAN, remaining INTEGER, reset_ms INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_now TIMESTAMPTZ := clock_timestamp();
    v_row public.api_rate_limits%ROWTYPE;
BEGIN
    IF length(p_key_hash) <> 64 OR p_limit < 1 OR p_window_ms < 1000 THEN
        RAISE EXCEPTION 'Invalid rate-limit parameters';
    END IF;

    INSERT INTO public.api_rate_limits AS limits (
        key_hash,
        window_started_at,
        expires_at,
        request_count,
        updated_at
    ) VALUES (
        p_key_hash,
        v_now,
        v_now + make_interval(secs => p_window_ms::DOUBLE PRECISION / 1000),
        1,
        v_now
    )
    ON CONFLICT (key_hash) DO UPDATE SET
        window_started_at = CASE
            WHEN limits.expires_at <= v_now THEN v_now
            ELSE limits.window_started_at
        END,
        expires_at = CASE
            WHEN limits.expires_at <= v_now
                THEN v_now + make_interval(secs => p_window_ms::DOUBLE PRECISION / 1000)
            ELSE limits.expires_at
        END,
        request_count = CASE
            WHEN limits.expires_at <= v_now THEN 1
            ELSE limits.request_count + 1
        END,
        updated_at = v_now
    RETURNING * INTO v_row;

    RETURN QUERY SELECT
        v_row.request_count <= p_limit,
        GREATEST(0, p_limit - v_row.request_count),
        GREATEST(0, CEIL(EXTRACT(EPOCH FROM (v_row.expires_at - v_now)) * 1000)::INTEGER);
END;
$$;

REVOKE ALL ON FUNCTION public.consume_api_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_api_rate_limit(TEXT, INTEGER, INTEGER) TO service_role;

CREATE OR REPLACE FUNCTION public.persist_chat_turn(
    p_conversation_id UUID,
    p_session_id TEXT,
    p_title TEXT,
    p_customer_language TEXT,
    p_user_message JSONB,
    p_assistant_message JSONB,
    p_recommendations JSONB,
    p_evaluation JSONB,
    p_claims JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_recommendation JSONB;
    v_claim JSONB;
BEGIN
    INSERT INTO public.conversations (
        id, session_id, title, customer_language, status, message_count
    ) VALUES (
        p_conversation_id, p_session_id, left(p_title, 100), p_customer_language, 'active', 0
    ) ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.messages (
        id, conversation_id, role, content, raw_constraints, is_flagged
    ) VALUES (
        (p_user_message->>'id')::UUID,
        p_conversation_id,
        'user',
        p_user_message->>'content',
        p_user_message->'raw_constraints',
        false
    );

    INSERT INTO public.messages (
        id, conversation_id, role, content, is_flagged, flag_reason,
        latency_ms, token_count, model, metadata
    ) VALUES (
        (p_assistant_message->>'id')::UUID,
        p_conversation_id,
        'assistant',
        p_assistant_message->>'content',
        COALESCE((p_assistant_message->>'is_flagged')::BOOLEAN, false),
        p_assistant_message->>'flag_reason',
        (p_assistant_message->>'latency_ms')::INTEGER,
        (p_assistant_message->>'token_count')::INTEGER,
        p_assistant_message->>'model',
        p_assistant_message->'metadata'
    );

    FOR v_recommendation IN
        SELECT value FROM jsonb_array_elements(COALESCE(p_recommendations, '[]'::JSONB))
    LOOP
        INSERT INTO public.message_recommendations (
            id, message_id, product_id, reason, matched_constraints, tradeoffs, rank_order
        ) VALUES (
            (v_recommendation->>'id')::UUID,
            (p_assistant_message->>'id')::UUID,
            (v_recommendation->>'product_id')::UUID,
            v_recommendation->>'reason',
            ARRAY(SELECT jsonb_array_elements_text(COALESCE(v_recommendation->'matched_constraints', '[]'::JSONB))),
            ARRAY(SELECT jsonb_array_elements_text(COALESCE(v_recommendation->'tradeoffs', '[]'::JSONB))),
            (v_recommendation->>'rank_order')::INTEGER
        );
    END LOOP;

    INSERT INTO public.message_evaluations (
        id, message_id, accuracy, hallucination_risk, blocked,
        should_regenerate, components, evaluator_model, prompt_version, decision
    ) VALUES (
        (p_evaluation->>'id')::UUID,
        (p_assistant_message->>'id')::UUID,
        (p_evaluation->>'accuracy')::NUMERIC,
        (p_evaluation->>'hallucination_risk')::NUMERIC,
        (p_evaluation->>'blocked')::BOOLEAN,
        (p_evaluation->>'should_regenerate')::BOOLEAN,
        p_evaluation->'components',
        p_evaluation->>'evaluator_model',
        p_evaluation->>'prompt_version',
        p_evaluation->>'decision'
    );

    FOR v_claim IN
        SELECT value FROM jsonb_array_elements(COALESCE(p_claims, '[]'::JSONB))
    LOOP
        INSERT INTO public.evaluation_claims (
            id, evaluation_id, product_id, claim_type, field, claimed_value,
            claim_text, critical, verdict, evidence_value, weight, reason
        ) VALUES (
            (v_claim->>'id')::UUID,
            (p_evaluation->>'id')::UUID,
            NULLIF(v_claim->>'product_id', '')::UUID,
            v_claim->>'claim_type',
            v_claim->>'field',
            v_claim->'claimed_value',
            v_claim->>'claim_text',
            (v_claim->>'critical')::BOOLEAN,
            v_claim->>'verdict',
            v_claim->'evidence_value',
            (v_claim->>'weight')::NUMERIC,
            v_claim->>'reason'
        );
    END LOOP;

    UPDATE public.conversations
    SET
        message_count = (
            SELECT COUNT(*)::INTEGER
            FROM public.messages
            WHERE messages.conversation_id = p_conversation_id
        ),
        average_accuracy = (
            SELECT ROUND(AVG(message_evaluations.accuracy), 2)
            FROM public.messages
            LEFT JOIN public.message_evaluations ON message_evaluations.message_id = messages.id
            WHERE messages.conversation_id = p_conversation_id
        ),
        average_hallucination_risk = (
            SELECT ROUND(AVG(message_evaluations.hallucination_risk), 2)
            FROM public.messages
            LEFT JOIN public.message_evaluations ON message_evaluations.message_id = messages.id
            WHERE messages.conversation_id = p_conversation_id
        ),
        status = CASE WHEN (p_evaluation->>'blocked')::BOOLEAN THEN 'active' ELSE status END,
        updated_at = NOW()
    WHERE id = p_conversation_id;

    RETURN p_conversation_id;
END;
$$;

REVOKE ALL ON FUNCTION public.persist_chat_turn(UUID, TEXT, TEXT, TEXT, JSONB, JSONB, JSONB, JSONB, JSONB)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.persist_chat_turn(UUID, TEXT, TEXT, TEXT, JSONB, JSONB, JSONB, JSONB, JSONB)
    TO service_role;

UPDATE public.assistant_settings
SET model_name = 'gemini-3.6-flash', updated_at = NOW()
WHERE name = 'default' AND model_name <> 'gemini-3.6-flash';

COMMIT;
