
INSERT INTO assistant_settings (id, name, system_prompt, temperature, model_name, max_output_tokens, personality_traits, is_active)
VALUES (
    '00000000-0000-4000-9000-000000000001',
    'default',
    'You are KicksGuide boutique concierge in Beirut, assisting sneaker enthusiasts with honest, factual guidance in Lebanese Arabizi, Arabic, and English.',
    0.20,
    'gemini-3.5-flash',
    1024,
    '{"tone": "warm", "expertise": "expert", "dialect": "lebanese_arabizi"}'::jsonb,
    true
)
ON CONFLICT (name) DO UPDATE SET
    system_prompt = EXCLUDED.system_prompt,
    temperature = EXCLUDED.temperature,
    model_name = EXCLUDED.model_name,
    updated_at = now();

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000001',
    'pace-one',
    'KG-RUN-01',
    'Pace One',
    'active',
    'road_running',
    'Engineered for daily distance and tempo pacing. Features high-stack responsive cushioning, breathable engineered mesh, and structured heel lockdown.',
    140,
    'USD',
    'unisex',
    ARRAY[40, 41, 42, 43, 44, 45]::numeric[],
    'Navy',
    '{"Electric Blue","Off-white"}'::text[],
    'Engineered Jacquard Mesh',
    'High-Abrasion Carbon Rubber',
    'Lace-up',
    'low',
    'round',
    260,
    'high',
    'high',
    'medium',
    'high',
    true,
    false,
    '{"Daily 10k mileage","Tempo pacing","Beirut Corniche distance running"}'::text[],
    '{"Heavy weightlifting","Muddy mountain trails"}'::text[],
    '{"Athletic","Modern Performance","Navy/Electric"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000001000400', '00000000-0000-4000-8000-000000000001', 40, 'in_stock', 'KG-RUN-01-40') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000001000410', '00000000-0000-4000-8000-000000000001', 41, 'in_stock', 'KG-RUN-01-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000001000420', '00000000-0000-4000-8000-000000000001', 42, 'in_stock', 'KG-RUN-01-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000001000430', '00000000-0000-4000-8000-000000000001', 43, 'in_stock', 'KG-RUN-01-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000001000440', '00000000-0000-4000-8000-000000000001', 44, 'in_stock', 'KG-RUN-01-44') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000001000450', '00000000-0000-4000-8000-000000000001', 45, 'in_stock', 'KG-RUN-01-45') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000001',
    '00000000-0000-4000-8000-000000000001',
    'external/pexels-8455975.jpeg',
    'https://images.pexels.com/photos/8455975/pexels-photo-8455975.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/8455975/',
    'Mikhail Nilov',
    NULL,
    'pexels',
    'Athlete wearing black and coral running shoes on a track',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000001',
    '00000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-a000-000000000001',
    'Navy',
    '{"Electric Blue","White"}'::text[],
    'low-top running',
    '{"mesh","rubber"}'::text[],
    'laces',
    'low',
    '{"running","sport"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000002',
    'tempo-grid',
    'KG-RUN-02',
    'Tempo Grid',
    'active',
    'road_running',
    'Featherweight interval racing silhouette built on flexible dual-density foam for quick transitions and cadence efficiency.',
    115,
    'USD',
    'unisex',
    ARRAY[38, 39, 40, 41, 42, 43, 44]::numeric[],
    'Black',
    '{"Cyan","Off-white"}'::text[],
    'Monofilament Ripstop Mesh',
    'Blown Rubber Outsole',
    'Lace-up',
    'low',
    'round',
    220,
    'medium',
    'medium',
    'high',
    'medium',
    true,
    false,
    '{"5k / 10k races","Interval training","Track workouts"}'::text[],
    '{"Severe overpronation","Rough mountain scree"}'::text[],
    '{"Speed","Technical Minimalist","Black/Cyan"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000002000380', '00000000-0000-4000-8000-000000000002', 38, 'in_stock', 'KG-RUN-02-38') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000002000390', '00000000-0000-4000-8000-000000000002', 39, 'in_stock', 'KG-RUN-02-39') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000002000400', '00000000-0000-4000-8000-000000000002', 40, 'in_stock', 'KG-RUN-02-40') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000002000410', '00000000-0000-4000-8000-000000000002', 41, 'in_stock', 'KG-RUN-02-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000002000420', '00000000-0000-4000-8000-000000000002', 42, 'in_stock', 'KG-RUN-02-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000002000430', '00000000-0000-4000-8000-000000000002', 43, 'in_stock', 'KG-RUN-02-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000002000440', '00000000-0000-4000-8000-000000000002', 44, 'in_stock', 'KG-RUN-02-44') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000002',
    '00000000-0000-4000-8000-000000000002',
    'external/pexels-5067702.jpeg',
    'https://images.pexels.com/photos/5067702/pexels-photo-5067702.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/5067702/',
    'Anna Shvets',
    NULL,
    'pexels',
    'Runner in performance sneakers standing on a stadium track',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000002',
    '00000000-0000-4000-8000-000000000002',
    '00000000-0000-4000-a000-000000000002',
    'Black',
    '{"Cyan","White"}'::text[],
    'low-top racer',
    '{"mesh","synthetic"}'::text[],
    'laces',
    'low',
    '{"fast","racer"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000003',
    'aero-mile',
    'KG-RUN-03',
    'Aero Mile',
    'active',
    'road_running',
    'Plush ultra-cushioned long run specialist designed to absorb continuous road impact over marathon distances.',
    165,
    'USD',
    'unisex',
    ARRAY[39, 40, 41, 42, 43, 44, 45, 46]::numeric[],
    'Off-white',
    '{"Electric Blue","Slate"}'::text[],
    'Circular Knit Textile',
    'Zoned Rubber Pods',
    'Lace-up',
    'low',
    'round',
    245,
    'high',
    'medium',
    'medium',
    'high',
    true,
    false,
    '{"Half marathon & marathon","Easy recovery runs","Long steady mileage"}'::text[],
    '{"Agility drills","Squat platform"}'::text[],
    '{"Max Cushion","Sleek Editorial","White/Blue"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000003000390', '00000000-0000-4000-8000-000000000003', 39, 'in_stock', 'KG-RUN-03-39') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000003000400', '00000000-0000-4000-8000-000000000003', 40, 'in_stock', 'KG-RUN-03-40') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000003000410', '00000000-0000-4000-8000-000000000003', 41, 'in_stock', 'KG-RUN-03-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000003000420', '00000000-0000-4000-8000-000000000003', 42, 'in_stock', 'KG-RUN-03-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000003000430', '00000000-0000-4000-8000-000000000003', 43, 'in_stock', 'KG-RUN-03-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000003000440', '00000000-0000-4000-8000-000000000003', 44, 'in_stock', 'KG-RUN-03-44') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000003000450', '00000000-0000-4000-8000-000000000003', 45, 'in_stock', 'KG-RUN-03-45') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000003000460', '00000000-0000-4000-8000-000000000003', 46, 'in_stock', 'KG-RUN-03-46') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000003',
    '00000000-0000-4000-8000-000000000003',
    'external/pexels-1257245.jpeg',
    'https://images.pexels.com/photos/1257245/pexels-photo-1257245.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/1257245/',
    'Chiara Caldarola',
    NULL,
    'pexels',
    'Close view of running shoes on a red athletics track',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000003',
    '00000000-0000-4000-8000-000000000003',
    '00000000-0000-4000-a000-000000000003',
    'Off-white',
    '{"Electric Blue","Slate"}'::text[],
    'max-cushion road',
    '{"knit","foam"}'::text[],
    'laces',
    'low',
    '{"cushion","long-run"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000004',
    'daily-step',
    'KG-WLK-01',
    'Daily Step',
    'active',
    'walking',
    'Accessible entry-level walker engineered for effortless step-in comfort and balanced all-day standing support.',
    85,
    'USD',
    'unisex',
    ARRAY[36, 37, 38, 39, 40, 41, 42, 43]::numeric[],
    'Mist Gray',
    '{"White","Slate"}'::text[],
    'Stretch Knit Upper',
    'Molded EVA Sole',
    'Lace-up',
    'low',
    'round',
    280,
    'high',
    'medium',
    'high',
    'medium',
    true,
    false,
    '{"Daily city errands","Office days on feet","Commuting"}'::text[],
    '{"Basketball cuts","Technical rock scrambling"}'::text[],
    '{"Minimalist Casual","Soft Tone","Everyday"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000004000360', '00000000-0000-4000-8000-000000000004', 36, 'in_stock', 'KG-WLK-01-36') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000004000370', '00000000-0000-4000-8000-000000000004', 37, 'in_stock', 'KG-WLK-01-37') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000004000380', '00000000-0000-4000-8000-000000000004', 38, 'in_stock', 'KG-WLK-01-38') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000004000390', '00000000-0000-4000-8000-000000000004', 39, 'in_stock', 'KG-WLK-01-39') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000004000400', '00000000-0000-4000-8000-000000000004', 40, 'in_stock', 'KG-WLK-01-40') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000004000410', '00000000-0000-4000-8000-000000000004', 41, 'in_stock', 'KG-WLK-01-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000004000420', '00000000-0000-4000-8000-000000000004', 42, 'in_stock', 'KG-WLK-01-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000004000430', '00000000-0000-4000-8000-000000000004', 43, 'in_stock', 'KG-WLK-01-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000004',
    '00000000-0000-4000-8000-000000000004',
    'external/pexels-1153838.jpeg',
    'https://images.pexels.com/photos/1153838/pexels-photo-1153838.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/1153838/',
    'Jens Mahnke',
    NULL,
    'pexels',
    'Black sneakers with red accents walking on a bright street',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000004',
    '00000000-0000-4000-8000-000000000004',
    '00000000-0000-4000-a000-000000000004',
    'Gray',
    '{"White"}'::text[],
    'comfort low-top',
    '{"knit","foam"}'::text[],
    'laces',
    'low',
    '{"walking","daily"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000005',
    'city-glide',
    'KG-WLK-02',
    'City Glide',
    'active',
    'walking',
    'Weather-treated all-day urban explorer with smooth rolling rocker geometry and water-repellent membrane.',
    110,
    'USD',
    'unisex',
    ARRAY[37, 38, 39, 40, 41, 42, 43, 44]::numeric[],
    'Navy',
    '{"Off-white","Cyan"}'::text[],
    'Water-Repellent Ballistic Nylon',
    'Wet-Traction Rubber',
    'Lace-up',
    'low',
    'round',
    250,
    'medium',
    'medium',
    'medium',
    'high',
    true,
    true,
    '{"All-day city walking","Unpredictable weather","Travel & transit"}'::text[],
    '{"Sprinting","Barbell training"}'::text[],
    '{"Urban Commuter","Navy/Cyan","Weatherproof"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000005000370', '00000000-0000-4000-8000-000000000005', 37, 'in_stock', 'KG-WLK-02-37') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000005000380', '00000000-0000-4000-8000-000000000005', 38, 'in_stock', 'KG-WLK-02-38') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000005000390', '00000000-0000-4000-8000-000000000005', 39, 'in_stock', 'KG-WLK-02-39') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000005000400', '00000000-0000-4000-8000-000000000005', 40, 'in_stock', 'KG-WLK-02-40') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000005000410', '00000000-0000-4000-8000-000000000005', 41, 'in_stock', 'KG-WLK-02-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000005000420', '00000000-0000-4000-8000-000000000005', 42, 'in_stock', 'KG-WLK-02-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000005000430', '00000000-0000-4000-8000-000000000005', 43, 'in_stock', 'KG-WLK-02-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000005000440', '00000000-0000-4000-8000-000000000005', 44, 'in_stock', 'KG-WLK-02-44') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000005',
    '00000000-0000-4000-8000-000000000005',
    'external/pexels-9692145.jpeg',
    'https://images.pexels.com/photos/9692145/pexels-photo-9692145.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/9692145/',
    'Sneep Crew',
    NULL,
    'pexels',
    'Blue sneakers with red laces walking on city pavement',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000005',
    '00000000-0000-4000-8000-000000000005',
    '00000000-0000-4000-a000-000000000005',
    'Navy',
    '{"Cyan","Off-white"}'::text[],
    'commuter sneaker',
    '{"nylon","rubber"}'::text[],
    'laces',
    'low',
    '{"walking","commuter"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000006',
    'longway',
    'KG-WLK-03',
    'Longway',
    'active',
    'walking',
    'Structured walking shoe built with a contoured footbed for high-mileage pedestrian days.',
    135,
    'USD',
    'unisex',
    ARRAY[38, 39, 40, 41, 42, 43, 44, 45]::numeric[],
    'Ink Black',
    '{"Slate","Electric Blue"}'::text[],
    'Structured Nubuck & Mesh',
    'Dual-Density Polyurethane',
    'Lace-up',
    'low',
    'round',
    310,
    'high',
    'high',
    'medium',
    'high',
    true,
    false,
    '{"High-mileage walking tours","Structured arch guidance","Long standing shifts"}'::text[],
    '{"Speed running","Court sports"}'::text[],
    '{"Supportive","Technical Comfort","Ink/Blue"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000006000380', '00000000-0000-4000-8000-000000000006', 38, 'in_stock', 'KG-WLK-03-38') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000006000390', '00000000-0000-4000-8000-000000000006', 39, 'in_stock', 'KG-WLK-03-39') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000006000400', '00000000-0000-4000-8000-000000000006', 40, 'in_stock', 'KG-WLK-03-40') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000006000410', '00000000-0000-4000-8000-000000000006', 41, 'in_stock', 'KG-WLK-03-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000006000420', '00000000-0000-4000-8000-000000000006', 42, 'in_stock', 'KG-WLK-03-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000006000430', '00000000-0000-4000-8000-000000000006', 43, 'in_stock', 'KG-WLK-03-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000006000440', '00000000-0000-4000-8000-000000000006', 44, 'in_stock', 'KG-WLK-03-44') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000006000450', '00000000-0000-4000-8000-000000000006', 45, 'in_stock', 'KG-WLK-03-45') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000006',
    '00000000-0000-4000-8000-000000000006',
    'external/pexels-12739982.jpeg',
    'https://images.pexels.com/photos/12739982/pexels-photo-12739982.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/12739982/',
    'Sneep Crew',
    NULL,
    'pexels',
    'White mesh sneakers photographed outdoors on stone',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000006',
    '00000000-0000-4000-8000-000000000006',
    '00000000-0000-4000-a000-000000000006',
    'Black',
    '{"Blue","Slate"}'::text[],
    'supportive low-top',
    '{"nubuck","mesh"}'::text[],
    'laces',
    'low',
    '{"support","walking"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000007',
    'core-lift',
    'KG-TRN-01',
    'Core Lift',
    'active',
    'training_gym',
    'Zero-drop, wide toe-box lifting shoe with ultra-dense non-compressible heel cup for squats, deadlifts, and power movements.',
    125,
    'USD',
    'unisex',
    ARRAY[39, 40, 41, 42, 43, 44, 45]::numeric[],
    'Black',
    '{"Electric Blue","Slate"}'::text[],
    'Reinforced Ripstop Canvas',
    'Flat Grippy Gum Rubber',
    'Lace-up with Metatarsal Strap',
    'low',
    'wide',
    320,
    'low',
    'high',
    'low',
    'high',
    true,
    false,
    '{"Barbell squats","Deadlifts","Powerlifting & strength sessions"}'::text[],
    '{"Road running","Marathon training"}'::text[],
    '{"Powerlifting","Flat Platform","Aggressive Black"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000007000390', '00000000-0000-4000-8000-000000000007', 39, 'in_stock', 'KG-TRN-01-39') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000007000400', '00000000-0000-4000-8000-000000000007', 40, 'in_stock', 'KG-TRN-01-40') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000007000410', '00000000-0000-4000-8000-000000000007', 41, 'in_stock', 'KG-TRN-01-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000007000420', '00000000-0000-4000-8000-000000000007', 42, 'in_stock', 'KG-TRN-01-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000007000430', '00000000-0000-4000-8000-000000000007', 43, 'in_stock', 'KG-TRN-01-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000007000440', '00000000-0000-4000-8000-000000000007', 44, 'in_stock', 'KG-TRN-01-44') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000007000450', '00000000-0000-4000-8000-000000000007', 45, 'in_stock', 'KG-TRN-01-45') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000007',
    '00000000-0000-4000-8000-000000000007',
    'external/pexels-7674491.jpeg',
    'https://images.pexels.com/photos/7674491/pexels-photo-7674491.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/7674491/',
    'cottonbro studio',
    NULL,
    'pexels',
    'Black training sneakers beside a barbell on a gym floor',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000007',
    '00000000-0000-4000-8000-000000000007',
    '00000000-0000-4000-a000-000000000007',
    'Black',
    '{"Electric Blue"}'::text[],
    'flat lifting sneaker',
    '{"canvas","flat rubber"}'::text[],
    'laces and strap',
    'low',
    '{"gym","lifting"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000008',
    'flex-circuit',
    'KG-TRN-02',
    'Flex Circuit',
    'active',
    'training_gym',
    'Multidirectional agility shoe designed with deep sole flex grooves and rubber sidewall wraps for box jumps and HIIT.',
    105,
    'USD',
    'unisex',
    ARRAY[38, 39, 40, 41, 42, 43, 44]::numeric[],
    'Navy',
    '{"Cyan","Off-white"}'::text[],
    'Abrasion-Resistant Mesh',
    'Zoned Agility Rubber',
    'Lace-up',
    'low',
    'round',
    270,
    'medium',
    'medium',
    'high',
    'high',
    true,
    false,
    '{"HIIT intervals","Plyometrics & box jumps","Agility ladders"}'::text[],
    '{"Heavy 1-rep-max squats","Mountain trails"}'::text[],
    '{"Agility","Cross-training","Navy/Cyan"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000008000380', '00000000-0000-4000-8000-000000000008', 38, 'in_stock', 'KG-TRN-02-38') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000008000390', '00000000-0000-4000-8000-000000000008', 39, 'in_stock', 'KG-TRN-02-39') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000008000400', '00000000-0000-4000-8000-000000000008', 40, 'in_stock', 'KG-TRN-02-40') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000008000410', '00000000-0000-4000-8000-000000000008', 41, 'in_stock', 'KG-TRN-02-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000008000420', '00000000-0000-4000-8000-000000000008', 42, 'in_stock', 'KG-TRN-02-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000008000430', '00000000-0000-4000-8000-000000000008', 43, 'in_stock', 'KG-TRN-02-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000008000440', '00000000-0000-4000-8000-000000000008', 44, 'in_stock', 'KG-TRN-02-44') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000008',
    '00000000-0000-4000-8000-000000000008',
    'external/pexels-7207545.jpeg',
    'https://images.pexels.com/photos/7207545/pexels-photo-7207545.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/7207545/',
    'cottonbro studio',
    NULL,
    'pexels',
    'Light training sneakers on an indoor wooden gym floor',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000008',
    '00000000-0000-4000-8000-000000000008',
    '00000000-0000-4000-a000-000000000008',
    'Navy',
    '{"Cyan","White"}'::text[],
    'circuit trainer',
    '{"mesh","rubber"}'::text[],
    'laces',
    'low',
    '{"agility","hiit"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000009',
    'stable-rep',
    'KG-TRN-03',
    'Stable Rep',
    'active',
    'training_gym',
    'Heavy-duty hybrid functional fitness sneaker with reinforced medial rope guards and firm dual-density heel wedge.',
    145,
    'USD',
    'unisex',
    ARRAY[40, 41, 42, 43, 44, 45, 46]::numeric[],
    'Slate Gray',
    '{"Ink","Electric Blue"}'::text[],
    'TPU Shielded Mesh',
    'Full-Length Solid Rubber',
    'Lace-up',
    'low',
    'round',
    295,
    'medium',
    'high',
    'medium',
    'high',
    true,
    false,
    '{"Cross-training","Rope climbs","Kettlebell complexes"}'::text[],
    '{"Long distance marathon running","Casual dining"}'::text[],
    '{"Functional Fitness","Heavy Training","Tactical Slate"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000009000400', '00000000-0000-4000-8000-000000000009', 40, 'in_stock', 'KG-TRN-03-40') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000009000410', '00000000-0000-4000-8000-000000000009', 41, 'in_stock', 'KG-TRN-03-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000009000420', '00000000-0000-4000-8000-000000000009', 42, 'in_stock', 'KG-TRN-03-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000009000430', '00000000-0000-4000-8000-000000000009', 43, 'in_stock', 'KG-TRN-03-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000009000440', '00000000-0000-4000-8000-000000000009', 44, 'in_stock', 'KG-TRN-03-44') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000009000450', '00000000-0000-4000-8000-000000000009', 45, 'in_stock', 'KG-TRN-03-45') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000009000460', '00000000-0000-4000-8000-000000000009', 46, 'in_stock', 'KG-TRN-03-46') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000009',
    '00000000-0000-4000-8000-000000000009',
    'external/pexels-30491959.jpeg',
    'https://images.pexels.com/photos/30491959/pexels-photo-30491959.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/30491959/',
    'Sami Abdullah',
    NULL,
    'pexels',
    'Bright orange training shoes on a dark gym floor',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000009',
    '00000000-0000-4000-8000-000000000009',
    '00000000-0000-4000-a000-000000000009',
    'Slate',
    '{"Ink","Blue"}'::text[],
    'functional trainer',
    '{"mesh","tpu","rubber"}'::text[],
    'laces',
    'low',
    '{"functional fitness","gym"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000010',
    'mono-low',
    'KG-LFS-01',
    'Mono Low',
    'active',
    'lifestyle_casual',
    'Refined low-profile court sneaker crafted in matte monochrome tones with supple microfiber lining and cushioned cupsole.',
    95,
    'USD',
    'unisex',
    ARRAY[36, 37, 38, 39, 40, 41, 42, 43, 44, 45]::numeric[],
    'Off-white',
    '{"Mist Gray","Navy"}'::text[],
    'Smooth Action Leather',
    'Stitched Rubber Cupsole',
    'Lace-up',
    'low',
    'almond',
    340,
    'medium',
    'medium',
    'medium',
    'medium',
    true,
    false,
    '{"Minimalist casual outfits","Tailored streetwear","Weekend gallery walks"}'::text[],
    '{"Track sprints","Wet mountain hiking"}'::text[],
    '{"Minimalist","Monochrome Clean","Subtle Navy Detail"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000010000360', '00000000-0000-4000-8000-000000000010', 36, 'in_stock', 'KG-LFS-01-36') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000010000370', '00000000-0000-4000-8000-000000000010', 37, 'in_stock', 'KG-LFS-01-37') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000010000380', '00000000-0000-4000-8000-000000000010', 38, 'in_stock', 'KG-LFS-01-38') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000010000390', '00000000-0000-4000-8000-000000000010', 39, 'in_stock', 'KG-LFS-01-39') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000010000400', '00000000-0000-4000-8000-000000000010', 40, 'in_stock', 'KG-LFS-01-40') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000010000410', '00000000-0000-4000-8000-000000000010', 41, 'in_stock', 'KG-LFS-01-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000010000420', '00000000-0000-4000-8000-000000000010', 42, 'in_stock', 'KG-LFS-01-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000010000430', '00000000-0000-4000-8000-000000000010', 43, 'in_stock', 'KG-LFS-01-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000010000440', '00000000-0000-4000-8000-000000000010', 44, 'in_stock', 'KG-LFS-01-44') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000010000450', '00000000-0000-4000-8000-000000000010', 45, 'in_stock', 'KG-LFS-01-45') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000010',
    '00000000-0000-4000-8000-000000000010',
    'external/pexels-32782660.jpeg',
    'https://images.pexels.com/photos/32782660/pexels-photo-32782660.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/32782660/',
    'Shalom Ejiofor',
    NULL,
    'pexels',
    'Contemporary sneakers styled on an urban street',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000010',
    '00000000-0000-4000-8000-000000000010',
    '00000000-0000-4000-a000-000000000010',
    'Off-white',
    '{"Gray","Navy"}'::text[],
    'minimal low-top',
    '{"leather","rubber"}'::text[],
    'laces',
    'low',
    '{"minimal","lifestyle"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000011',
    'canvas-shift',
    'KG-LFS-02',
    'Canvas Shift',
    'active',
    'lifestyle_casual',
    'Lightweight heritage canvas sneaker offering effortless seasonal breathability and vulcanized relaxed comfort.',
    70,
    'USD',
    'unisex',
    ARRAY[36, 37, 38, 39, 40, 41, 42, 43, 44]::numeric[],
    'Black',
    '{"Off-white"}'::text[],
    '12oz Organic Cotton Canvas',
    'Vulcanized Rubber',
    'Lace-up',
    'low',
    'round',
    290,
    'low',
    'low',
    'high',
    'medium',
    true,
    false,
    '{"Warm weather casual","Budget everyday wear","Café afternoons"}'::text[],
    '{"High-impact sports","Rainy commute"}'::text[],
    '{"Retro Canvas","Classic Contrast","Black/White"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000011000360', '00000000-0000-4000-8000-000000000011', 36, 'in_stock', 'KG-LFS-02-36') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000011000370', '00000000-0000-4000-8000-000000000011', 37, 'in_stock', 'KG-LFS-02-37') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000011000380', '00000000-0000-4000-8000-000000000011', 38, 'in_stock', 'KG-LFS-02-38') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000011000390', '00000000-0000-4000-8000-000000000011', 39, 'in_stock', 'KG-LFS-02-39') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000011000400', '00000000-0000-4000-8000-000000000011', 40, 'in_stock', 'KG-LFS-02-40') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000011000410', '00000000-0000-4000-8000-000000000011', 41, 'in_stock', 'KG-LFS-02-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000011000420', '00000000-0000-4000-8000-000000000011', 42, 'in_stock', 'KG-LFS-02-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000011000430', '00000000-0000-4000-8000-000000000011', 43, 'in_stock', 'KG-LFS-02-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000011000440', '00000000-0000-4000-8000-000000000011', 44, 'in_stock', 'KG-LFS-02-44') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000011',
    '00000000-0000-4000-8000-000000000011',
    'external/pexels-15045073.jpeg',
    'https://images.pexels.com/photos/15045073/pexels-photo-15045073.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/15045073/',
    'Liane Cumming',
    NULL,
    'pexels',
    'Black casual sneakers on a concrete city street',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000011',
    '00000000-0000-4000-8000-000000000011',
    '00000000-0000-4000-a000-000000000011',
    'Black',
    '{"White"}'::text[],
    'canvas plimsoll',
    '{"canvas","rubber"}'::text[],
    'laces',
    'low',
    '{"casual","retro"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000012',
    'metro-court',
    'KG-LFS-03',
    'Metro Court',
    'active',
    'lifestyle_casual',
    'Elevated premium leather court silhouette with padded collar, navy quarter accents, and shock-absorbing insole.',
    130,
    'USD',
    'unisex',
    ARRAY[38, 39, 40, 41, 42, 43, 44, 45, 46]::numeric[],
    'White',
    '{"Navy","Cyan"}'::text[],
    'Full-Grain Leather',
    'Density-Tuned Rubber Sole',
    'Lace-up',
    'low',
    'round',
    360,
    'medium',
    'medium',
    'medium',
    'medium',
    true,
    false,
    '{"Smart-casual office","Dinner outfits","Premium boutique styling"}'::text[],
    '{"HIIT agility workouts","Muddy terrains"}'::text[],
    '{"Luxury Court","Full-grain Leather","Editorial Accent"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000012000380', '00000000-0000-4000-8000-000000000012', 38, 'in_stock', 'KG-LFS-03-38') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000012000390', '00000000-0000-4000-8000-000000000012', 39, 'in_stock', 'KG-LFS-03-39') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000012000400', '00000000-0000-4000-8000-000000000012', 40, 'in_stock', 'KG-LFS-03-40') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000012000410', '00000000-0000-4000-8000-000000000012', 41, 'in_stock', 'KG-LFS-03-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000012000420', '00000000-0000-4000-8000-000000000012', 42, 'in_stock', 'KG-LFS-03-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000012000430', '00000000-0000-4000-8000-000000000012', 43, 'in_stock', 'KG-LFS-03-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000012000440', '00000000-0000-4000-8000-000000000012', 44, 'in_stock', 'KG-LFS-03-44') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000012000450', '00000000-0000-4000-8000-000000000012', 45, 'in_stock', 'KG-LFS-03-45') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000012000460', '00000000-0000-4000-8000-000000000012', 46, 'in_stock', 'KG-LFS-03-46') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000012',
    '00000000-0000-4000-8000-000000000012',
    'external/pexels-6705219.jpeg',
    'https://images.pexels.com/photos/6705219/pexels-photo-6705219.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/6705219/',
    'Montage Art Media',
    NULL,
    'pexels',
    'Minimal white low-top sneaker photographed from the side',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000012',
    '00000000-0000-4000-8000-000000000012',
    '00000000-0000-4000-a000-000000000012',
    'White',
    '{"Navy","Cyan"}'::text[],
    'luxury court low',
    '{"leather","rubber"}'::text[],
    'laces',
    'low',
    '{"premium","smart-casual"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000013',
    'ridge-grip',
    'KG-TRL-01',
    'Ridge Grip',
    'active',
    'trail_outdoor',
    'Heavy-duty technical trail runner with 5mm multidirectional traction lugs, water-resistant membrane, and stone shield.',
    155,
    'USD',
    'unisex',
    ARRAY[40, 41, 42, 43, 44, 45, 46]::numeric[],
    'Dark Navy',
    '{"Slate","Electric Blue"}'::text[],
    'Weather-Treated Technical Mesh',
    'Sticky High-Grip Lug Rubber',
    'Speed Lace System',
    'low',
    'round',
    350,
    'high',
    'high',
    'medium',
    'high',
    false,
    true,
    '{"Rocky mountain hiking","Mount Lebanon ridges","Technical scree ascents"}'::text[],
    '{"Indoor hardwood basketball","Asphalt marathon racing"}'::text[],
    '{"Rugged Outdoor","Lugged Sole","Navy/Slate/Blue"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000013000400', '00000000-0000-4000-8000-000000000013', 40, 'in_stock', 'KG-TRL-01-40') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000013000410', '00000000-0000-4000-8000-000000000013', 41, 'in_stock', 'KG-TRL-01-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000013000420', '00000000-0000-4000-8000-000000000013', 42, 'in_stock', 'KG-TRL-01-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000013000430', '00000000-0000-4000-8000-000000000013', 43, 'in_stock', 'KG-TRL-01-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000013000440', '00000000-0000-4000-8000-000000000013', 44, 'in_stock', 'KG-TRL-01-44') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000013000450', '00000000-0000-4000-8000-000000000013', 45, 'in_stock', 'KG-TRL-01-45') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000013000460', '00000000-0000-4000-8000-000000000013', 46, 'in_stock', 'KG-TRL-01-46') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000013',
    '00000000-0000-4000-8000-000000000013',
    'external/pexels-27852942.jpeg',
    'https://images.pexels.com/photos/27852942/pexels-photo-27852942.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/27852942/',
    'Marek Piwnicki',
    NULL,
    'pexels',
    'Orange hiking shoes standing on a muddy rocky trail',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000013',
    '00000000-0000-4000-8000-000000000013',
    '00000000-0000-4000-a000-000000000013',
    'Navy',
    '{"Slate","Electric Blue"}'::text[],
    'trail runner',
    '{"technical mesh","deep lugs"}'::text[],
    'speed laces',
    'low',
    '{"hiking","outdoor"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000014',
    'dustline',
    'KG-TRL-02',
    'Dustline',
    'active',
    'trail_outdoor',
    'Fast-packing gravel trail shoe designed with high breathability for hot dry summer terrain and loose packed dirt.',
    120,
    'USD',
    'unisex',
    ARRAY[38, 39, 40, 41, 42, 43, 44, 45]::numeric[],
    'Warm Gray',
    '{"Slate","Cyan"}'::text[],
    'High-Ventilation Mesh Upper',
    'Gravel Traction Rubber',
    'Lace-up',
    'low',
    'round',
    300,
    'medium',
    'medium',
    'high',
    'high',
    true,
    false,
    '{"Gravel paths","Summer trail runs","Fast hiking in warm dry weather"}'::text[],
    '{"Deep mud bogging","Snow/ice scrambles"}'::text[],
    '{"Fast Trail","Warm Dust Tone","Cyan Pop"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000014000380', '00000000-0000-4000-8000-000000000014', 38, 'in_stock', 'KG-TRL-02-38') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000014000390', '00000000-0000-4000-8000-000000000014', 39, 'in_stock', 'KG-TRL-02-39') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000014000400', '00000000-0000-4000-8000-000000000014', 40, 'in_stock', 'KG-TRL-02-40') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000014000410', '00000000-0000-4000-8000-000000000014', 41, 'in_stock', 'KG-TRL-02-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000014000420', '00000000-0000-4000-8000-000000000014', 42, 'in_stock', 'KG-TRL-02-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000014000430', '00000000-0000-4000-8000-000000000014', 43, 'in_stock', 'KG-TRL-02-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000014000440', '00000000-0000-4000-8000-000000000014', 44, 'in_stock', 'KG-TRL-02-44') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000014000450', '00000000-0000-4000-8000-000000000014', 45, 'in_stock', 'KG-TRL-02-45') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000014',
    '00000000-0000-4000-8000-000000000014',
    'external/pexels-4761868.jpeg',
    'https://images.pexels.com/photos/4761868/pexels-photo-4761868.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/4761868/',
    'Gantas Vaičiulėnas',
    NULL,
    'pexels',
    'Hiking sneakers resting on rocky mountain terrain',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000014',
    '00000000-0000-4000-8000-000000000014',
    '00000000-0000-4000-a000-000000000014',
    'Gray',
    '{"Slate","Cyan"}'::text[],
    'light trail shoe',
    '{"mesh","traction lugs"}'::text[],
    'laces',
    'low',
    '{"trail","lightweight"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000015',
    'terra-run',
    'KG-TRL-03',
    'Terra Run',
    'active',
    'trail_outdoor',
    'All-weather mountain running shoe featuring a seam-sealed waterproof lining, responsive rocker midsole, and reinforced toe bumper.',
    170,
    'USD',
    'unisex',
    ARRAY[39, 40, 41, 42, 43, 44, 45]::numeric[],
    'Black',
    '{"Electric Blue","Cyan"}'::text[],
    'Seam-Sealed Hydrophobic Ripstop',
    'Wet-Condition Cleat Compound',
    'Lace-up with Lace Garage',
    'low',
    'wide',
    325,
    'high',
    'high',
    'medium',
    'high',
    false,
    true,
    '{"Wet autumn/spring trails","Mountain marathons","Technical rock & mud"}'::text[],
    '{"Indoor court games","Casual loungewear"}'::text[],
    '{"Technical Trail","Waterproof Shield","Black/Electric"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000015000390', '00000000-0000-4000-8000-000000000015', 39, 'in_stock', 'KG-TRL-03-39') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000015000400', '00000000-0000-4000-8000-000000000015', 40, 'in_stock', 'KG-TRL-03-40') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000015000410', '00000000-0000-4000-8000-000000000015', 41, 'in_stock', 'KG-TRL-03-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000015000420', '00000000-0000-4000-8000-000000000015', 42, 'in_stock', 'KG-TRL-03-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000015000430', '00000000-0000-4000-8000-000000000015', 43, 'in_stock', 'KG-TRL-03-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000015000440', '00000000-0000-4000-8000-000000000015', 44, 'in_stock', 'KG-TRL-03-44') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000015000450', '00000000-0000-4000-8000-000000000015', 45, 'in_stock', 'KG-TRL-03-45') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000015',
    '00000000-0000-4000-8000-000000000015',
    'external/pexels-9159954.jpeg',
    'https://images.pexels.com/photos/9159954/pexels-photo-9159954.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/9159954/',
    'Darina Belonogova',
    NULL,
    'pexels',
    'Hiking shoes stepping across moss-covered rocks',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000015',
    '00000000-0000-4000-8000-000000000015',
    '00000000-0000-4000-a000-000000000015',
    'Black',
    '{"Electric Blue","Cyan"}'::text[],
    'waterproof trail runner',
    '{"ripstop","rubber lugs"}'::text[],
    'laces',
    'low',
    '{"waterproof","extreme-trail"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000016',
    'pivot-high',
    'KG-CRT-01',
    'Pivot High',
    'active',
    'court_basketball',
    'High-top performance court shoe engineered with padded Achilles collar, dual pivot circles, and rigid TPU torsional shank.',
    160,
    'USD',
    'unisex',
    ARRAY[41, 42, 43, 44, 45, 46]::numeric[],
    'Navy',
    '{"White","Electric Blue"}'::text[],
    'Reinforced Synthetic & Molded Foam',
    'Herringbone Hardwood Rubber',
    'High-Lace with Ankle Lock Eyelet',
    'high',
    'round',
    410,
    'high',
    'high',
    'medium',
    'high',
    true,
    false,
    '{"Indoor hardwood basketball","Aggressive post cuts","Ankle collar lock-in"}'::text[],
    '{"Long distance road running","Powerlifting squats"}'::text[],
    '{"High-Top Basketball","Navy/White/Blue","Performance Court"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000016000410', '00000000-0000-4000-8000-000000000016', 41, 'in_stock', 'KG-CRT-01-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000016000420', '00000000-0000-4000-8000-000000000016', 42, 'in_stock', 'KG-CRT-01-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000016000430', '00000000-0000-4000-8000-000000000016', 43, 'in_stock', 'KG-CRT-01-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000016000440', '00000000-0000-4000-8000-000000000016', 44, 'in_stock', 'KG-CRT-01-44') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000016000450', '00000000-0000-4000-8000-000000000016', 45, 'in_stock', 'KG-CRT-01-45') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000016000460', '00000000-0000-4000-8000-000000000016', 46, 'in_stock', 'KG-CRT-01-46') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000016',
    '00000000-0000-4000-8000-000000000016',
    'external/pexels-18188539.jpeg',
    'https://images.pexels.com/photos/18188539/pexels-photo-18188539.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/18188539/',
    'Wolrider YURTSEVEN',
    NULL,
    'pexels',
    'Basketball sneakers positioned with a ball on an outdoor court',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000016',
    '00000000-0000-4000-8000-000000000016',
    '00000000-0000-4000-a000-000000000016',
    'Navy',
    '{"White","Electric Blue"}'::text[],
    'high-top basketball',
    '{"synthetic","herringbone rubber"}'::text[],
    'high laces',
    'high',
    '{"basketball","high-top"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000017',
    'court-drive',
    'KG-CRT-02',
    'Court Drive',
    'active',
    'court_basketball',
    'Mid-cut guard sneaker designed for low-to-the-ground responsiveness, rapid directional changes, and perimeter defense.',
    125,
    'USD',
    'unisex',
    ARRAY[40, 41, 42, 43, 44, 45]::numeric[],
    'Black',
    '{"Cyan","Off-white"}'::text[],
    'Breathable Layered Mesh & Synthetic',
    'Radial Traction Rubber',
    'Lace-up',
    'mid',
    'round',
    380,
    'medium',
    'high',
    'high',
    'high',
    true,
    false,
    '{"Point guard fast breaks","Indoor court cuts","All-court perimeter play"}'::text[],
    '{"Trail scree hiking","Daily desk wear"}'::text[],
    '{"Mid-Cut Court","Agile Basketball","Black/Cyan"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000017000400', '00000000-0000-4000-8000-000000000017', 40, 'in_stock', 'KG-CRT-02-40') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000017000410', '00000000-0000-4000-8000-000000000017', 41, 'in_stock', 'KG-CRT-02-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000017000420', '00000000-0000-4000-8000-000000000017', 42, 'in_stock', 'KG-CRT-02-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000017000430', '00000000-0000-4000-8000-000000000017', 43, 'in_stock', 'KG-CRT-02-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000017000440', '00000000-0000-4000-8000-000000000017', 44, 'in_stock', 'KG-CRT-02-44') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000017000450', '00000000-0000-4000-8000-000000000017', 45, 'in_stock', 'KG-CRT-02-45') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000017',
    '00000000-0000-4000-8000-000000000017',
    'external/pexels-3731916.jpeg',
    'https://images.pexels.com/photos/3731916/pexels-photo-3731916.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/3731916/',
    'Philipe Moreira',
    NULL,
    'pexels',
    'Athletes in sneakers standing together on a basketball court',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000017',
    '00000000-0000-4000-8000-000000000017',
    '00000000-0000-4000-a000-000000000017',
    'Black',
    '{"Cyan","Off-white"}'::text[],
    'mid-cut basketball',
    '{"mesh","synthetic","rubber"}'::text[],
    'laces',
    'mid',
    '{"court","basketball"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000018',
    'bounce-guard',
    'KG-CRT-03',
    'Bounce Guard',
    'active',
    'court_basketball',
    'High-impact outdoor asphalt basketball shoe built with extra-thick abrasion-resistant rubber and explosive rebound foam.',
    140,
    'USD',
    'unisex',
    ARRAY[39, 40, 41, 42, 43, 44, 45, 46]::numeric[],
    'Slate Gray',
    '{"Navy","Electric Blue"}'::text[],
    'Heavy-Gauge Synthetic Leather',
    'Outdoor-Grade Asphalt Rubber',
    'Lace-up with Midfoot Support Wings',
    'mid',
    'round',
    395,
    'high',
    'high',
    'medium',
    'high',
    true,
    false,
    '{"Outdoor asphalt pickup games","High-impact jumping","Long court sessions"}'::text[],
    '{"Marathon training","Squatting on wooden platform"}'::text[],
    '{"Asphalt Court","Mid-Top Durable","Slate/Blue"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000018000390', '00000000-0000-4000-8000-000000000018', 39, 'in_stock', 'KG-CRT-03-39') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000018000400', '00000000-0000-4000-8000-000000000018', 40, 'in_stock', 'KG-CRT-03-40') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000018000410', '00000000-0000-4000-8000-000000000018', 41, 'in_stock', 'KG-CRT-03-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000018000420', '00000000-0000-4000-8000-000000000018', 42, 'in_stock', 'KG-CRT-03-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000018000430', '00000000-0000-4000-8000-000000000018', 43, 'in_stock', 'KG-CRT-03-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000018000440', '00000000-0000-4000-8000-000000000018', 44, 'in_stock', 'KG-CRT-03-44') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000018000450', '00000000-0000-4000-8000-000000000018', 45, 'in_stock', 'KG-CRT-03-45') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000018000460', '00000000-0000-4000-8000-000000000018', 46, 'in_stock', 'KG-CRT-03-46') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000018',
    '00000000-0000-4000-8000-000000000018',
    'external/pexels-31606159.jpeg',
    'https://images.pexels.com/photos/31606159/pexels-photo-31606159.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/31606159/',
    'Juan manuel Perez',
    NULL,
    'pexels',
    'Monochrome close-up of basketball shoes and a ball on court',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000018',
    '00000000-0000-4000-8000-000000000018',
    '00000000-0000-4000-a000-000000000018',
    'Slate',
    '{"Navy","Electric Blue"}'::text[],
    'mid-top asphalt court',
    '{"synthetic leather","dense rubber"}'::text[],
    'laces',
    'mid',
    '{"outdoor court","streetball"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000019',
    'deck-low',
    'KG-SKT-01',
    'Deck Low',
    'active',
    'skate_retro',
    'Pure flat vulcanized low-top with double-stitched suede ollie patch and sticky herringbone board grip.',
    80,
    'USD',
    'unisex',
    ARRAY[37, 38, 39, 40, 41, 42, 43, 44, 45]::numeric[],
    'Black',
    '{"Off-white"}'::text[],
    'Reinforced Heavy Suede & Canvas',
    'Vulcanized Waffle Gum Rubber',
    'Lace-up',
    'low',
    'round',
    360,
    'low',
    'medium',
    'high',
    'high',
    false,
    false,
    '{"Street skateboarding","Direct board feel","Low-profile casual wear"}'::text[],
    '{"Running mileage","Aerobic workout classes"}'::text[],
    '{"Skate Classic","Vulcanized Sole","Black/White"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000019000370', '00000000-0000-4000-8000-000000000019', 37, 'in_stock', 'KG-SKT-01-37') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000019000380', '00000000-0000-4000-8000-000000000019', 38, 'in_stock', 'KG-SKT-01-38') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000019000390', '00000000-0000-4000-8000-000000000019', 39, 'in_stock', 'KG-SKT-01-39') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000019000400', '00000000-0000-4000-8000-000000000019', 40, 'in_stock', 'KG-SKT-01-40') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000019000410', '00000000-0000-4000-8000-000000000019', 41, 'in_stock', 'KG-SKT-01-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000019000420', '00000000-0000-4000-8000-000000000019', 42, 'in_stock', 'KG-SKT-01-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000019000430', '00000000-0000-4000-8000-000000000019', 43, 'in_stock', 'KG-SKT-01-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000019000440', '00000000-0000-4000-8000-000000000019', 44, 'in_stock', 'KG-SKT-01-44') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000019000450', '00000000-0000-4000-8000-000000000019', 45, 'in_stock', 'KG-SKT-01-45') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000019',
    '00000000-0000-4000-8000-000000000019',
    'external/pexels-18134109.jpeg',
    'https://images.pexels.com/photos/18134109/pexels-photo-18134109.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/18134109/',
    'Ömer Derinyar',
    NULL,
    'pexels',
    'Black low-top skate shoes standing beside a skateboard',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000019',
    '00000000-0000-4000-8000-000000000019',
    '00000000-0000-4000-a000-000000000019',
    'Black',
    '{"White"}'::text[],
    'low-top skate',
    '{"suede","canvas","gum sole"}'::text[],
    'laces',
    'low',
    '{"skate","street"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000020',
    'gum-classic',
    'KG-SKT-02',
    'Gum Classic',
    'active',
    'skate_retro',
    'Retro European indoor terrace sneaker styled in supple deep navy suede with heritage honey gum sole.',
    90,
    'USD',
    'unisex',
    ARRAY[36, 37, 38, 39, 40, 41, 42, 43, 44]::numeric[],
    'Deep Navy',
    '{"Honey Gum","Off-white"}'::text[],
    'Silky Suede & T-Toe Overlay',
    'Honey Gum Rubber Outsole',
    'Lace-up',
    'low',
    'almond',
    345,
    'medium',
    'medium',
    'medium',
    'high',
    true,
    false,
    '{"Retro terrace styling","Café casual","All-day gum sole comfort"}'::text[],
    '{"Distance running","Wet trail terrain"}'::text[],
    '{"Terrace Retro","Honey Gum Sole","Navy Suede"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000020000360', '00000000-0000-4000-8000-000000000020', 36, 'in_stock', 'KG-SKT-02-36') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000020000370', '00000000-0000-4000-8000-000000000020', 37, 'in_stock', 'KG-SKT-02-37') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000020000380', '00000000-0000-4000-8000-000000000020', 38, 'in_stock', 'KG-SKT-02-38') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000020000390', '00000000-0000-4000-8000-000000000020', 39, 'in_stock', 'KG-SKT-02-39') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000020000400', '00000000-0000-4000-8000-000000000020', 40, 'in_stock', 'KG-SKT-02-40') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000020000410', '00000000-0000-4000-8000-000000000020', 41, 'in_stock', 'KG-SKT-02-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000020000420', '00000000-0000-4000-8000-000000000020', 42, 'in_stock', 'KG-SKT-02-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000020000430', '00000000-0000-4000-8000-000000000020', 43, 'in_stock', 'KG-SKT-02-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000020000440', '00000000-0000-4000-8000-000000000020', 44, 'in_stock', 'KG-SKT-02-44') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000020',
    '00000000-0000-4000-8000-000000000020',
    'external/pexels-7946172.jpeg',
    'https://images.pexels.com/photos/7946172/pexels-photo-7946172.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/7946172/',
    'Tima Miroshnichenko',
    NULL,
    'pexels',
    'Skater balancing a sneaker on a board at an indoor skatepark',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000020',
    '00000000-0000-4000-8000-000000000020',
    '00000000-0000-4000-a000-000000000020',
    'Navy',
    '{"Honey Gum","White"}'::text[],
    'retro terrace low',
    '{"suede","gum rubber"}'::text[],
    'laces',
    'low',
    '{"retro","terrace","lifestyle"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;

INSERT INTO products (
    id, slug, sku, name, status, use_group, description, price_amount, currency,
    gender_fit, available_sizes, primary_color, secondary_colors, upper_material,
    outsole_material, closure_type, ankle_profile, toe_shape, weight_grams,
    cushioning_level, support_level, flexibility_level, grip_level, breathable,
    water_resistant, best_for, not_recommended_for, visual_style_tags, stock_status
) VALUES (
    '00000000-0000-4000-8000-000000000021',
    'block-90',
    'KG-SKT-03',
    'Block 90',
    'active',
    'skate_retro',
    'Chunky 1990s skate silhouette featuring fat padded tongue, layered leather panels, and air-pocket heel unit.',
    115,
    'USD',
    'unisex',
    ARRAY[39, 40, 41, 42, 43, 44, 45, 46]::numeric[],
    'Off-white',
    '{"Mist Gray","Electric Blue"}'::text[],
    'Multi-layered Action Leather & Mesh',
    'Cupsole with Shock Heel Core',
    'Fat Flat Laces',
    'mid',
    'wide',
    390,
    'high',
    'medium',
    'low',
    'medium',
    true,
    false,
    '{"90s streetwear aesthetic","Impact protection skate","Bold retro statement"}'::text[],
    '{"Marathon training","Court agility cuts"}'::text[],
    '{"Chunky 90s","Padded Collar","Vintage Streetwear"}'::text[],
    'in_stock'
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    status = EXCLUDED.status,
    use_group = EXCLUDED.use_group,
    description = EXCLUDED.description,
    price_amount = EXCLUDED.price_amount,
    available_sizes = EXCLUDED.available_sizes,
    stock_status = EXCLUDED.stock_status,
    updated_at = now();

INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000021000390', '00000000-0000-4000-8000-000000000021', 39, 'in_stock', 'KG-SKT-03-39') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000021000400', '00000000-0000-4000-8000-000000000021', 40, 'in_stock', 'KG-SKT-03-40') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000021000410', '00000000-0000-4000-8000-000000000021', 41, 'in_stock', 'KG-SKT-03-41') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000021000420', '00000000-0000-4000-8000-000000000021', 42, 'in_stock', 'KG-SKT-03-42') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000021000430', '00000000-0000-4000-8000-000000000021', 43, 'in_stock', 'KG-SKT-03-43') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000021000440', '00000000-0000-4000-8000-000000000021', 44, 'in_stock', 'KG-SKT-03-44') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000021000450', '00000000-0000-4000-8000-000000000021', 45, 'in_stock', 'KG-SKT-03-45') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;
INSERT INTO product_variants (id, product_id, size, stock_status, sku) VALUES ('00000000-0000-4000-c000-000021000460', '00000000-0000-4000-8000-000000000021', 46, 'in_stock', 'KG-SKT-03-46') ON CONFLICT (product_id, size) DO UPDATE SET stock_status = EXCLUDED.stock_status, sku = EXCLUDED.sku;

INSERT INTO product_images (
    id, product_id, storage_path, public_url, source_page_url, photographer,
    photographer_profile_url, source_license, alt_text, focal_point_x, focal_point_y, is_primary
) VALUES (
    '00000000-0000-4000-a000-000000000021',
    '00000000-0000-4000-8000-000000000021',
    'external/pexels-8993109.jpeg',
    'https://images.pexels.com/photos/8993109/pexels-photo-8993109.jpeg?auto=compress&cs=tinysrgb&w=1200',
    'https://www.pexels.com/photo/8993109/',
    'Tamara Martina',
    NULL,
    'pexels',
    'Black and white skate sneakers riding on city pavement',
    0.5,
    0.5,
    true
)
ON CONFLICT (id) DO UPDATE SET
    public_url = EXCLUDED.public_url,
    storage_path = EXCLUDED.storage_path,
    alt_text = EXCLUDED.alt_text;

INSERT INTO product_visual_analysis (
    id, product_id, image_id, primary_color, secondary_colors, silhouette,
    apparent_materials, closure_type, ankle_profile, style_tags, owner_reviewed, confidence
) VALUES (
    '00000000-0000-4000-b000-000000000021',
    '00000000-0000-4000-8000-000000000021',
    '00000000-0000-4000-a000-000000000021',
    'Off-white',
    '{"Gray","Electric Blue"}'::text[],
    'chunky 90s skate',
    '{"leather","thick foam"}'::text[],
    'fat laces',
    'mid',
    '{"90s","chunky","skate"}'::text[],
    true,
    1.000
)
ON CONFLICT (id) DO UPDATE SET
    primary_color = EXCLUDED.primary_color,
    secondary_colors = EXCLUDED.secondary_colors,
    silhouette = EXCLUDED.silhouette,
    apparent_materials = EXCLUDED.apparent_materials,
    owner_reviewed = EXCLUDED.owner_reviewed;
