BEGIN;

ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS reviewer_visible BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS idx_conversations_reviewer_visible_created
  ON public.conversations (reviewer_visible, created_at DESC)
  WHERE reviewer_visible = true;

CREATE OR REPLACE FUNCTION public.sync_conversation_reviewer_visibility()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.role = 'assistant'
     AND COALESCE((NEW.metadata->>'shareForReview')::BOOLEAN, false) THEN
    UPDATE public.conversations
       SET reviewer_visible = true, updated_at = now()
     WHERE id = NEW.conversation_id;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_sync_conversation_reviewer_visibility ON public.messages;
CREATE TRIGGER trg_sync_conversation_reviewer_visibility
AFTER INSERT ON public.messages
FOR EACH ROW EXECUTE FUNCTION public.sync_conversation_reviewer_visibility();

CREATE OR REPLACE FUNCTION public.replace_product_image(p_product_id UUID, p_image JSONB)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_row public.product_images%ROWTYPE;
BEGIN
  PERFORM 1 FROM public.products WHERE id = p_product_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Product not found'; END IF;
  IF COALESCE((p_image->>'is_primary')::BOOLEAN, true) THEN
    UPDATE public.product_images SET is_primary = false, updated_at = now()
      WHERE product_id = p_product_id AND is_primary = true;
  END IF;
  INSERT INTO public.product_images(product_id, storage_path, public_url, source_page_url,
    photographer, photographer_profile_url, source_license, retrieved_at, alt_text,
    focal_point_x, focal_point_y, is_primary)
  VALUES (p_product_id, p_image->>'storage_path', p_image->>'public_url', p_image->>'source_page_url',
    p_image->>'photographer', NULLIF(p_image->>'photographer_profile_url',''), p_image->>'source_license',
    COALESCE((p_image->>'retrieved_at')::TIMESTAMPTZ, now()), p_image->>'alt_text',
    (p_image->>'focal_point_x')::NUMERIC, (p_image->>'focal_point_y')::NUMERIC,
    COALESCE((p_image->>'is_primary')::BOOLEAN, true)) RETURNING * INTO v_row;
  DELETE FROM public.product_visual_analysis WHERE product_id = p_product_id;
  RETURN to_jsonb(v_row);
END $$;

CREATE OR REPLACE FUNCTION public.save_product_variant(p_product_id UUID, p_variant JSONB)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_row public.product_variants%ROWTYPE;
BEGIN
  PERFORM 1 FROM public.products WHERE id = p_product_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Product not found'; END IF;
  INSERT INTO public.product_variants(product_id,size,stock_status,sku,price_override,updated_at)
  VALUES(p_product_id,(p_variant->>'size')::NUMERIC,p_variant->>'stock_status',NULLIF(p_variant->>'sku',''),NULL,now())
  ON CONFLICT(product_id,size) DO UPDATE SET stock_status=excluded.stock_status,
    sku=excluded.sku,price_override=NULL,updated_at=now() RETURNING * INTO v_row;
  UPDATE public.products SET
    available_sizes=COALESCE((SELECT array_agg(size ORDER BY size) FROM public.product_variants
      WHERE product_id=p_product_id AND stock_status<>'out_of_stock'),'{}'::NUMERIC[]),
    stock_status=CASE WHEN EXISTS(SELECT 1 FROM public.product_variants WHERE product_id=p_product_id AND stock_status='in_stock')
      THEN 'in_stock' WHEN EXISTS(SELECT 1 FROM public.product_variants WHERE product_id=p_product_id AND stock_status='low_stock')
      THEN 'low_stock' ELSE 'out_of_stock' END, updated_at=now()
    WHERE id=p_product_id;
  RETURN to_jsonb(v_row);
END $$;

REVOKE ALL ON FUNCTION public.replace_product_image(UUID, JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.save_product_variant(UUID, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.replace_product_image(UUID, JSONB) TO service_role;
GRANT EXECUTE ON FUNCTION public.save_product_variant(UUID, JSONB) TO service_role;

COMMIT;
