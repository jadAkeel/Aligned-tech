ALTER TABLE public.assistant_settings
  ALTER COLUMN model_name SET DEFAULT 'gemini-3.6-flash';

UPDATE public.assistant_settings
SET model_name = 'gemini-3.6-flash',
    updated_at = NOW()
WHERE model_name IN ('gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash');
