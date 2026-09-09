
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT ON TABLE
    public.products,
    public.product_variants,
    public.product_images,
    public.product_visual_analysis
TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    public.products,
    public.product_variants,
    public.product_images,
    public.product_visual_analysis,
    public.assistant_settings
TO authenticated;

GRANT SELECT ON TABLE
    public.conversations,
    public.messages,
    public.message_recommendations,
    public.message_evaluations,
    public.evaluation_claims,
    public.report_links,
    public.feedback
TO authenticated;

GRANT ALL PRIVILEGES ON TABLE
    public.products,
    public.product_variants,
    public.product_images,
    public.product_visual_analysis,
    public.assistant_settings,
    public.conversations,
    public.messages,
    public.message_recommendations,
    public.message_evaluations,
    public.evaluation_claims,
    public.report_links,
    public.feedback
TO service_role;

GRANT EXECUTE ON FUNCTION public.is_owner() TO authenticated;
