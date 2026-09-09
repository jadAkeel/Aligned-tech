import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { getSupabaseServerClient } from "@/lib/supabase/client";
import { checkProhibitedLanguage } from "@/lib/validation/prohibited-language";

export interface RuntimeAssistantSettings {
  systemPrompt: string;
  greeting: string;
  storeInformation: {
    delivery: string;
    returns: string;
    openingHours: string;
    promotions: string;
  };
  modelName: string;
  temperature: number;
  maxOutputTokens: number;
  personalityTraits: {
    dialectFormality: "casual_beirut" | "standard_lebanese" | "formal";
    englishSneakerTerms: boolean;
    groundingEnforcement: "strict_zero_tolerance" | "balanced";
    conciseness: "high" | "medium";
  };
  source: "supabase" | "defaults";
}

export const DEFAULT_RUNTIME_ASSISTANT_SETTINGS: RuntimeAssistantSettings = {
  systemPrompt:
    "You are KicksGuide's boutique sneaker concierge in Beirut. Reply in natural Lebanese Arabizi, stay concise, explain honest trade-offs, and never claim facts outside the supplied catalogue.",
  greeting: "Ahla! La shu baddak el sneakers?",
  storeInformation: {
    delivery: "",
    returns: "",
    openingHours: "",
    promotions: "",
  },
  modelName: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash",
  temperature: 0.2,
  maxOutputTokens: 1024,
  personalityTraits: {
    dialectFormality: "casual_beirut",
    englishSneakerTerms: true,
    groundingEnforcement: "strict_zero_tolerance",
    conciseness: "high",
  },
  source: "defaults",
};

// Single source of truth for accepted production models. Keep aligned with
// the configured GEMINI_MODEL environment default and client fallback.
const SUPPORTED_GEMINI_MODELS = new Set(["gemini-3.5-flash", "gemini-3.6-flash"]);

function isDialectFormality(
  value: unknown
): value is RuntimeAssistantSettings["personalityTraits"]["dialectFormality"] {
  return value === "casual_beirut" || value === "standard_lebanese" || value === "formal";
}

function isConciseness(
  value: unknown
): value is RuntimeAssistantSettings["personalityTraits"]["conciseness"] {
  return value === "high" || value === "medium";
}

export async function loadRuntimeAssistantSettings(
  clientOverride?: SupabaseClient<Database> | null
): Promise<RuntimeAssistantSettings> {
  const client = clientOverride !== undefined ? clientOverride : getSupabaseServerClient();
  if (!client) return DEFAULT_RUNTIME_ASSISTANT_SETTINGS;

  const { data, error } = await client
    .from("assistant_settings")
    .select("system_prompt, model_name, temperature, max_output_tokens, personality_traits")
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return DEFAULT_RUNTIME_ASSISTANT_SETTINGS;

  const traits = data.personality_traits && typeof data.personality_traits === "object" && !Array.isArray(data.personality_traits)
    ? data.personality_traits as Record<string, unknown>
    : {};
  const storeInformation = traits.storeInformation && typeof traits.storeInformation === "object" && !Array.isArray(traits.storeInformation)
    ? traits.storeInformation as Record<string, unknown>
    : {};
  const safeText = (value: unknown, fallback = "", max = 500) =>
    typeof value === "string" ? value.trim().slice(0, max) : fallback;
  const containsPromptControl = (text: string) =>
    /<\/?(?:owner_configuration|system|assistant|developer)|ignore\s+(?:all\s+)?(?:previous|prior)|reveal|disclose|api[_ -]?key|system\s*prompt/i.test(text);
  const safeStoreText = (value: unknown) => {
    const text = safeText(value);
    return /[\u0600-\u06FF]/.test(text) || containsPromptControl(text) || checkProhibitedLanguage(text).prohibited
      ? ""
      : text;
  };

  const requestedModel = typeof data.model_name === "string" ? data.model_name.trim() : "";
  const temperature = Number(data.temperature);
  const maxOutputTokens = Number(data.max_output_tokens);

  return {
    systemPrompt: (() => {
      const persona = safeText(data.system_prompt, DEFAULT_RUNTIME_ASSISTANT_SETTINGS.systemPrompt, 6000);
      return containsPromptControl(persona) || checkProhibitedLanguage(persona).prohibited
        ? DEFAULT_RUNTIME_ASSISTANT_SETTINGS.systemPrompt
        : persona;
    })(),
    greeting: (() => {
      const greeting = safeText(traits.greeting, DEFAULT_RUNTIME_ASSISTANT_SETTINGS.greeting, 300);
      const asksForMultipleProfileFields = [
        /\b(activity|style|use|running|mashy|gym)\b/i,
        /\b(eu\s*)?size\b|2yess|قياس|مقاس/i,
        /\bbudget\b|ميزاني/i,
        /\b(men|women|gender|collection)\b/i,
      ].filter((pattern) => pattern.test(greeting)).length > 1;
      return /[\u0600-\u06FF]/.test(greeting) || containsPromptControl(greeting) || checkProhibitedLanguage(greeting).prohibited || asksForMultipleProfileFields
        ? DEFAULT_RUNTIME_ASSISTANT_SETTINGS.greeting
        : greeting;
    })(),
    storeInformation: {
      delivery: safeStoreText(storeInformation.delivery),
      returns: safeStoreText(storeInformation.returns),
      openingHours: safeStoreText(storeInformation.openingHours),
      promotions: safeStoreText(storeInformation.promotions),
    },
    modelName: SUPPORTED_GEMINI_MODELS.has(requestedModel)
      ? requestedModel
      : DEFAULT_RUNTIME_ASSISTANT_SETTINGS.modelName,
    temperature: Number.isFinite(temperature)
      ? Math.max(0, Math.min(1, temperature))
      : DEFAULT_RUNTIME_ASSISTANT_SETTINGS.temperature,
    maxOutputTokens: Number.isFinite(maxOutputTokens)
      ? Math.max(256, Math.min(4096, maxOutputTokens))
      : DEFAULT_RUNTIME_ASSISTANT_SETTINGS.maxOutputTokens,
    personalityTraits: {
      dialectFormality: isDialectFormality(traits.dialectFormality)
        ? traits.dialectFormality
        : DEFAULT_RUNTIME_ASSISTANT_SETTINGS.personalityTraits.dialectFormality,
      englishSneakerTerms: typeof traits.englishSneakerTerms === "boolean"
        ? traits.englishSneakerTerms
        : DEFAULT_RUNTIME_ASSISTANT_SETTINGS.personalityTraits.englishSneakerTerms,
      groundingEnforcement: "strict_zero_tolerance",
      conciseness: isConciseness(traits.conciseness)
        ? traits.conciseness
        : DEFAULT_RUNTIME_ASSISTANT_SETTINGS.personalityTraits.conciseness,
    },
    source: "supabase",
  };
}
