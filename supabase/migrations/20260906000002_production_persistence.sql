
ALTER TABLE messages ADD COLUMN IF NOT EXISTS model TEXT;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS metadata JSONB;

CREATE INDEX IF NOT EXISTS idx_report_links_token_hash_active
    ON report_links (token_hash)
    WHERE is_revoked = false;

CREATE INDEX IF NOT EXISTS idx_feedback_report_link_id
    ON feedback (report_link_id);
