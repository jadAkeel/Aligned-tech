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
