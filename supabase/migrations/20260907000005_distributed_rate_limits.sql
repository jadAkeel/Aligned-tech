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
