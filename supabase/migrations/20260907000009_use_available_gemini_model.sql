ALTER TABLE public.assistant_settings
  ALTER COLUMN model_name SET DEFAULT 'gemini-3.5-flash';

UPDATE public.assistant_settings
SET model_name = 'gemini-3.5-flash',
    updated_at = NOW()
WHERE is_active = TRUE
  AND model_name NOT IN ('gemini-3.5-flash', 'gemini-3.6-flash', 'gemini-3.8-flash');
