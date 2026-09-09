
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    sku TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
    use_group TEXT NOT NULL CHECK (use_group IN (
        'road_running',
        'walking',
        'training_gym',
        'lifestyle_casual',
        'trail_outdoor',
        'court_basketball',
        'skate_retro'
    )),
    description TEXT NOT NULL,
    price_amount NUMERIC(10, 2) NOT NULL CHECK (price_amount >= 0),
    currency TEXT NOT NULL DEFAULT 'USD' CHECK (currency = 'USD'),
    gender_fit TEXT NOT NULL CHECK (gender_fit IN ('men', 'women', 'unisex')),
    available_sizes NUMERIC[] NOT NULL DEFAULT '{}',
    primary_color TEXT NOT NULL,
    secondary_colors TEXT[] NOT NULL DEFAULT '{}',
    upper_material TEXT NOT NULL,
    outsole_material TEXT NOT NULL,
    closure_type TEXT NOT NULL,
    ankle_profile TEXT NOT NULL DEFAULT 'unknown' CHECK (ankle_profile IN ('low', 'mid', 'high', 'unknown')),
    toe_shape TEXT NOT NULL DEFAULT 'unknown' CHECK (toe_shape IN ('round', 'almond', 'wide', 'unknown')),
    weight_grams INTEGER CHECK (weight_grams IS NULL OR weight_grams > 0),
    cushioning_level TEXT NOT NULL DEFAULT 'unknown' CHECK (cushioning_level IN ('low', 'medium', 'high', 'unknown')),
    support_level TEXT NOT NULL DEFAULT 'unknown' CHECK (support_level IN ('low', 'medium', 'high', 'unknown')),
    flexibility_level TEXT NOT NULL DEFAULT 'unknown' CHECK (flexibility_level IN ('low', 'medium', 'high', 'unknown')),
    grip_level TEXT NOT NULL DEFAULT 'unknown' CHECK (grip_level IN ('low', 'medium', 'high', 'unknown')),
    breathable BOOLEAN,
    water_resistant BOOLEAN,
    best_for TEXT[] NOT NULL DEFAULT '{}',
    not_recommended_for TEXT[] NOT NULL DEFAULT '{}',
    visual_style_tags TEXT[] NOT NULL DEFAULT '{}',
    stock_status TEXT NOT NULL DEFAULT 'in_stock' CHECK (stock_status IN ('in_stock', 'low_stock', 'out_of_stock')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_products_status ON products(status);
CREATE INDEX idx_products_use_group ON products(use_group);
CREATE INDEX idx_products_price_amount ON products(price_amount);
CREATE INDEX idx_products_stock_status ON products(stock_status);
CREATE INDEX idx_products_gender_fit ON products(gender_fit);
CREATE INDEX idx_products_slug ON products(slug);

CREATE TRIGGER trg_products_updated_at
BEFORE UPDATE ON products
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

CREATE TABLE product_variants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    size NUMERIC NOT NULL CHECK (size > 0),
    stock_status TEXT NOT NULL DEFAULT 'in_stock' CHECK (stock_status IN ('in_stock', 'low_stock', 'out_of_stock')),
    sku TEXT UNIQUE,
    price_override NUMERIC(10, 2) CHECK (price_override IS NULL OR price_override >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_product_variants_product_size UNIQUE (product_id, size)
);

CREATE INDEX idx_product_variants_product_id ON product_variants(product_id);
CREATE INDEX idx_product_variants_size ON product_variants(size);
CREATE INDEX idx_product_variants_stock_status ON product_variants(stock_status);

CREATE TRIGGER trg_product_variants_updated_at
BEFORE UPDATE ON product_variants
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

CREATE TABLE product_images (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    storage_path TEXT NOT NULL,
    public_url TEXT NOT NULL,
    source_page_url TEXT NOT NULL,
    photographer TEXT NOT NULL,
    photographer_profile_url TEXT,
    source_license TEXT NOT NULL CHECK (source_license IN ('pexels', 'unsplash')),
    retrieved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    alt_text TEXT NOT NULL,
    focal_point_x NUMERIC CHECK (focal_point_x IS NULL OR (focal_point_x >= 0 AND focal_point_x <= 1)),
    focal_point_y NUMERIC CHECK (focal_point_y IS NULL OR (focal_point_y >= 0 AND focal_point_y <= 1)),
    is_primary BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_product_images_product_id ON product_images(product_id);
CREATE INDEX idx_product_images_is_primary ON product_images(product_id, is_primary);

CREATE TRIGGER trg_product_images_updated_at
BEFORE UPDATE ON product_images
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

CREATE TABLE product_visual_analysis (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    image_id UUID REFERENCES product_images(id) ON DELETE SET NULL,
    primary_color TEXT NOT NULL,
    secondary_colors TEXT[] NOT NULL DEFAULT '{}',
    silhouette TEXT NOT NULL,
    apparent_materials TEXT[] NOT NULL DEFAULT '{}',
    closure_type TEXT NOT NULL,
    ankle_profile TEXT NOT NULL DEFAULT 'unknown' CHECK (ankle_profile IN ('low', 'mid', 'high', 'unknown')),
    style_tags TEXT[] NOT NULL DEFAULT '{}',
    owner_reviewed BOOLEAN NOT NULL DEFAULT false,
    confidence NUMERIC(4, 3) CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
    raw_analysis JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_product_visual_analysis_product_id ON product_visual_analysis(product_id);
CREATE INDEX idx_product_visual_analysis_owner_reviewed ON product_visual_analysis(owner_reviewed);

CREATE TRIGGER trg_product_visual_analysis_updated_at
BEFORE UPDATE ON product_visual_analysis
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

CREATE TABLE assistant_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE DEFAULT 'default',
    system_prompt TEXT NOT NULL,
    temperature NUMERIC(3, 2) NOT NULL DEFAULT 0.20 CHECK (temperature >= 0 AND temperature <= 2),
    model_name TEXT NOT NULL DEFAULT 'gemini-2.5-flash',
    max_output_tokens INTEGER NOT NULL DEFAULT 1024 CHECK (max_output_tokens > 0),
    personality_traits JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_assistant_settings_name ON assistant_settings(name);
CREATE INDEX idx_assistant_settings_is_active ON assistant_settings(is_active);

CREATE TRIGGER trg_assistant_settings_updated_at
BEFORE UPDATE ON assistant_settings
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

CREATE TABLE conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id TEXT NOT NULL,
    title TEXT,
    customer_language TEXT NOT NULL DEFAULT 'arabizi',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
    message_count INTEGER NOT NULL DEFAULT 0 CHECK (message_count >= 0),
    average_accuracy NUMERIC(5, 2) CHECK (average_accuracy IS NULL OR (average_accuracy >= 0 AND average_accuracy <= 100)),
    average_hallucination_risk NUMERIC(5, 2) CHECK (average_hallucination_risk IS NULL OR (average_hallucination_risk >= 0 AND average_hallucination_risk <= 100)),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_conversations_created_at ON conversations(created_at DESC);
CREATE INDEX idx_conversations_session_id ON conversations(session_id);
CREATE INDEX idx_conversations_status ON conversations(status);

CREATE TRIGGER trg_conversations_updated_at
BEFORE UPDATE ON conversations
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content TEXT NOT NULL,
    raw_constraints JSONB,
    is_flagged BOOLEAN NOT NULL DEFAULT false,
    flag_reason TEXT,
    latency_ms INTEGER CHECK (latency_ms IS NULL OR latency_ms >= 0),
    token_count INTEGER CHECK (token_count IS NULL OR token_count >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_messages_conversation_created ON messages(conversation_id, created_at ASC);
CREATE INDEX idx_messages_is_flagged ON messages(is_flagged) WHERE is_flagged = true;
CREATE INDEX idx_messages_role ON messages(role);

CREATE TABLE message_recommendations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    matched_constraints TEXT[] NOT NULL DEFAULT '{}',
    tradeoffs TEXT[] NOT NULL DEFAULT '{}',
    rank_order INTEGER NOT NULL DEFAULT 1 CHECK (rank_order >= 1),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_message_recommendations_message_id ON message_recommendations(message_id);
CREATE INDEX idx_message_recommendations_product_id ON message_recommendations(product_id);

CREATE TABLE message_evaluations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    message_id UUID NOT NULL UNIQUE REFERENCES messages(id) ON DELETE CASCADE,
    accuracy NUMERIC(5, 2) NOT NULL CHECK (accuracy >= 0 AND accuracy <= 100),
    hallucination_risk NUMERIC(5, 2) NOT NULL CHECK (hallucination_risk >= 0 AND hallucination_risk <= 100),
    blocked BOOLEAN NOT NULL DEFAULT false,
    should_regenerate BOOLEAN NOT NULL DEFAULT false,
    components JSONB NOT NULL,
    evaluator_model TEXT,
    prompt_version TEXT NOT NULL,
    decision TEXT NOT NULL CHECK (decision IN ('display', 'regenerate', 'block')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_message_evaluations_message_id ON message_evaluations(message_id);
CREATE INDEX idx_message_evaluations_decision ON message_evaluations(decision);
CREATE INDEX idx_message_evaluations_hallucination_risk ON message_evaluations(hallucination_risk);
CREATE INDEX idx_message_evaluations_blocked ON message_evaluations(blocked) WHERE blocked = true;

CREATE TABLE evaluation_claims (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    evaluation_id UUID NOT NULL REFERENCES message_evaluations(id) ON DELETE CASCADE,
    product_id UUID REFERENCES products(id) ON DELETE CASCADE,
    claim_type TEXT NOT NULL CHECK (claim_type IN ('catalogue_fact', 'visual_fact', 'constraint_match', 'subjective_opinion')),
    field TEXT,
    claimed_value JSONB,
    claim_text TEXT NOT NULL,
    critical BOOLEAN NOT NULL DEFAULT false,
    verdict TEXT NOT NULL CHECK (verdict IN ('supported', 'unsupported', 'contradicted')),
    evidence_value JSONB,
    weight NUMERIC(5, 2) NOT NULL DEFAULT 1.0 CHECK (weight >= 0),
    reason TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_evaluation_claims_evaluation_id ON evaluation_claims(evaluation_id);
CREATE INDEX idx_evaluation_claims_product_id ON evaluation_claims(product_id);
CREATE INDEX idx_evaluation_claims_verdict ON evaluation_claims(verdict);
CREATE INDEX idx_evaluation_claims_critical ON evaluation_claims(critical) WHERE critical = true;

CREATE TABLE report_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    is_revoked BOOLEAN NOT NULL DEFAULT false,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_accessed_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX idx_report_links_token_hash ON report_links(token_hash);
CREATE INDEX idx_report_links_conversation_id ON report_links(conversation_id);
CREATE INDEX idx_report_links_active ON report_links(is_revoked, expires_at);

CREATE TABLE feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    rating INTEGER CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5)),
    comment TEXT,
    report_link_id UUID REFERENCES report_links(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_feedback_conversation_id ON feedback(conversation_id);
CREATE INDEX idx_feedback_rating ON feedback(rating);


ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_visual_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE assistant_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE evaluation_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read products"
    ON products FOR SELECT
    USING (true);

CREATE POLICY "Owner insert products"
    ON products FOR INSERT
    TO authenticated
    WITH CHECK (true);

CREATE POLICY "Owner update products"
    ON products FOR UPDATE
    TO authenticated
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Owner delete products"
    ON products FOR DELETE
    TO authenticated
    USING (true);

CREATE POLICY "Public read product variants"
    ON product_variants FOR SELECT
    USING (true);

CREATE POLICY "Owner insert product variants"
    ON product_variants FOR INSERT
    TO authenticated
    WITH CHECK (true);

CREATE POLICY "Owner update product variants"
    ON product_variants FOR UPDATE
    TO authenticated
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Owner delete product variants"
    ON product_variants FOR DELETE
    TO authenticated
    USING (true);

CREATE POLICY "Public read product images"
    ON product_images FOR SELECT
    USING (true);

CREATE POLICY "Owner insert product images"
    ON product_images FOR INSERT
    TO authenticated
    WITH CHECK (true);

CREATE POLICY "Owner update product images"
    ON product_images FOR UPDATE
    TO authenticated
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Owner delete product images"
    ON product_images FOR DELETE
    TO authenticated
    USING (true);

CREATE POLICY "Public read product visual analysis"
    ON product_visual_analysis FOR SELECT
    USING (true);

CREATE POLICY "Owner insert product visual analysis"
    ON product_visual_analysis FOR INSERT
    TO authenticated
    WITH CHECK (true);

CREATE POLICY "Owner update product visual analysis"
    ON product_visual_analysis FOR UPDATE
    TO authenticated
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Owner delete product visual analysis"
    ON product_visual_analysis FOR DELETE
    TO authenticated
    USING (true);

CREATE POLICY "Public read assistant settings"
    ON assistant_settings FOR SELECT
    USING (true);

CREATE POLICY "Owner insert assistant settings"
    ON assistant_settings FOR INSERT
    TO authenticated
    WITH CHECK (true);

CREATE POLICY "Owner update assistant settings"
    ON assistant_settings FOR UPDATE
    TO authenticated
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Owner delete assistant settings"
    ON assistant_settings FOR DELETE
    TO authenticated
    USING (true);

CREATE POLICY "Public read conversations"
    ON conversations FOR SELECT
    USING (true);

CREATE POLICY "Server write conversations"
    ON conversations FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Public read messages"
    ON messages FOR SELECT
    USING (true);

CREATE POLICY "Server write messages"
    ON messages FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Public read message recommendations"
    ON message_recommendations FOR SELECT
    USING (true);

CREATE POLICY "Server write message recommendations"
    ON message_recommendations FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Public read message evaluations"
    ON message_evaluations FOR SELECT
    USING (true);

CREATE POLICY "Server write message evaluations"
    ON message_evaluations FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Public read evaluation claims"
    ON evaluation_claims FOR SELECT
    USING (true);

CREATE POLICY "Server write evaluation claims"
    ON evaluation_claims FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Server manage report links"
    ON report_links FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Owner read report links"
    ON report_links FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Public read feedback"
    ON feedback FOR SELECT
    USING (true);

CREATE POLICY "Server write feedback"
    ON feedback FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);


CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = public, auth
AS $$
    SELECT COALESCE(auth.jwt() -> 'app_metadata' ->> 'role' = 'owner', false);
$$;

REVOKE ALL ON FUNCTION public.is_owner() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_owner() TO authenticated;

DROP POLICY "Public read products" ON products;
DROP POLICY "Owner insert products" ON products;
DROP POLICY "Owner update products" ON products;
DROP POLICY "Owner delete products" ON products;
CREATE POLICY "Public read active products" ON products FOR SELECT
    TO anon, authenticated USING (status = 'active');
CREATE POLICY "Owner read all products" ON products FOR SELECT
    TO authenticated USING (public.is_owner());
CREATE POLICY "Owner manage products" ON products FOR ALL
    TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());

DROP POLICY "Public read product variants" ON product_variants;
DROP POLICY "Owner insert product variants" ON product_variants;
DROP POLICY "Owner update product variants" ON product_variants;
DROP POLICY "Owner delete product variants" ON product_variants;
CREATE POLICY "Public read active product variants" ON product_variants FOR SELECT
    TO anon, authenticated
    USING (EXISTS (SELECT 1 FROM products p WHERE p.id = product_id AND p.status = 'active'));
CREATE POLICY "Owner read all product variants" ON product_variants FOR SELECT
    TO authenticated USING (public.is_owner());
CREATE POLICY "Owner manage product variants" ON product_variants FOR ALL
    TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());

DROP POLICY "Public read product images" ON product_images;
DROP POLICY "Owner insert product images" ON product_images;
DROP POLICY "Owner update product images" ON product_images;
DROP POLICY "Owner delete product images" ON product_images;
CREATE POLICY "Public read active product images" ON product_images FOR SELECT
    TO anon, authenticated
    USING (EXISTS (SELECT 1 FROM products p WHERE p.id = product_id AND p.status = 'active'));
CREATE POLICY "Owner read all product images" ON product_images FOR SELECT
    TO authenticated USING (public.is_owner());
CREATE POLICY "Owner manage product images" ON product_images FOR ALL
    TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());

DROP POLICY "Public read product visual analysis" ON product_visual_analysis;
DROP POLICY "Owner insert product visual analysis" ON product_visual_analysis;
DROP POLICY "Owner update product visual analysis" ON product_visual_analysis;
DROP POLICY "Owner delete product visual analysis" ON product_visual_analysis;
CREATE POLICY "Public read approved visual analysis" ON product_visual_analysis FOR SELECT
    TO anon, authenticated
    USING (
        owner_reviewed
        AND EXISTS (SELECT 1 FROM products p WHERE p.id = product_id AND p.status = 'active')
    );
CREATE POLICY "Owner read all visual analysis" ON product_visual_analysis FOR SELECT
    TO authenticated USING (public.is_owner());
CREATE POLICY "Owner manage visual analysis" ON product_visual_analysis FOR ALL
    TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());

DROP POLICY "Public read assistant settings" ON assistant_settings;
DROP POLICY "Owner insert assistant settings" ON assistant_settings;
DROP POLICY "Owner update assistant settings" ON assistant_settings;
DROP POLICY "Owner delete assistant settings" ON assistant_settings;
CREATE POLICY "Owner read assistant settings" ON assistant_settings FOR SELECT
    TO authenticated USING (public.is_owner());
CREATE POLICY "Owner manage assistant settings" ON assistant_settings FOR ALL
    TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());

DROP POLICY "Public read conversations" ON conversations;
DROP POLICY "Public read messages" ON messages;
DROP POLICY "Public read message recommendations" ON message_recommendations;
DROP POLICY "Public read message evaluations" ON message_evaluations;
DROP POLICY "Public read evaluation claims" ON evaluation_claims;
DROP POLICY "Public read feedback" ON feedback;
DROP POLICY "Owner read report links" ON report_links;

CREATE POLICY "Owner read conversations" ON conversations FOR SELECT
    TO authenticated USING (public.is_owner());
CREATE POLICY "Owner read messages" ON messages FOR SELECT
    TO authenticated USING (public.is_owner());
CREATE POLICY "Owner read message recommendations" ON message_recommendations FOR SELECT
    TO authenticated USING (public.is_owner());
CREATE POLICY "Owner read message evaluations" ON message_evaluations FOR SELECT
    TO authenticated USING (public.is_owner());
CREATE POLICY "Owner read evaluation claims" ON evaluation_claims FOR SELECT
    TO authenticated USING (public.is_owner());
CREATE POLICY "Owner read report links" ON report_links FOR SELECT
    TO authenticated USING (public.is_owner());
CREATE POLICY "Owner read feedback" ON feedback FOR SELECT
    TO authenticated USING (public.is_owner());

DROP INDEX idx_products_slug;
DROP INDEX idx_report_links_token_hash;
DROP INDEX idx_product_images_is_primary;
CREATE UNIQUE INDEX idx_product_images_one_primary
    ON product_images(product_id)
    WHERE is_primary = true;
