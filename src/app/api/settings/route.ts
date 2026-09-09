import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseServerClient } from "@/lib/supabase/client";
import { verifyOwnerAuthorization } from "@/lib/auth/server-auth";
import { INITIAL_ASSISTANT_SETTINGS } from "@/features/dashboard/dashboard-data";
import type { Json } from "@/lib/supabase/types";
import { checkProhibitedLanguage } from "@/lib/validation/prohibited-language";
import {
  DEFAULT_RUNTIME_ASSISTANT_SETTINGS,
  loadRuntimeAssistantSettings,
} from "@/lib/persistence/assistant-settings-repository";

import { enforceDistributedRateLimit, SETTINGS_RATE_LIMIT } from "@/lib/security/rate-limiter";

export const dynamic = "force-dynamic";

export const ALLOWED_GEMINI_MODELS = ["gemini-3.5-flash"] as const;

export type AllowedGeminiModel = (typeof ALLOWED_GEMINI_MODELS)[number];

const hasPromptControlLanguage = (value: string) =>
  /<\/?(?:owner_configuration|system|assistant|developer)|ignore\s+(?:all\s+)?(?:previous|prior)|reveal|disclose|api[_ -]?key|system\s*prompt/i.test(value);

const safeOwnerText = (value: string) =>
  !hasPromptControlLanguage(value) && !checkProhibitedLanguage(value).prohibited;

const storeTextSchema = z.string().trim().max(500)
  .refine((value) => !/[\u0600-\u06FF]/.test(value), "Use Latin-character Lebanese Arabizi or English")
  .refine(safeOwnerText, "Store information cannot contain unsafe language or prompt-control instructions");

const UpdateSettingsSchema = z.object({
  modelName: z.enum(ALLOWED_GEMINI_MODELS),
  systemPrompt: z.string().trim().min(10).max(6000)
    .refine(safeOwnerText, "Persona cannot contain unsafe language or prompt-control instructions"),
  greeting: z.string().trim().min(3).max(300)
    .refine((value) => !/[\u0600-\u06FF]/.test(value), "Greeting must use Latin-character Arabizi or English")
    .refine(safeOwnerText, "Greeting cannot contain unsafe language or prompt-control instructions"),
  storeInformation: z.object({
    delivery: storeTextSchema,
    returns: storeTextSchema,
    openingHours: storeTextSchema,
    promotions: storeTextSchema,
  }).strict(),
  temperature: z.number().min(0).max(1.0),
  maxOutputTokens: z.number().min(256).max(4096),
  personalityTraits: z.object({
    dialectFormality: z.enum(["casual_beirut", "standard_lebanese", "formal"]),
    englishSneakerTerms: z.boolean(),
    groundingEnforcement: z.literal("strict_zero_tolerance"),
    conciseness: z.enum(["high", "medium"]),
  }).strict(),
}).strict();

export const REDACTED_PROMPT_NOTICE =
  "[PROTECTED - Boutique owner authorization required to inspect internal prompt instructions]";


export async function GET(request?: Request) {
  if (request) {
    const rateLimitResponse = await enforceDistributedRateLimit(
      request,
      "settings",
      SETTINGS_RATE_LIMIT
    );
    if (rateLimitResponse) return rateLimitResponse;
  }


  const auth = await verifyOwnerAuthorization(request);
  const isOwner = auth.authorized;

  const client = getSupabaseServerClient();
  if (!client) {
    const effectivePrompt = isOwner
      ? DEFAULT_RUNTIME_ASSISTANT_SETTINGS.systemPrompt
      : REDACTED_PROMPT_NOTICE;

    return NextResponse.json({
      success: true,
      source: "fallback",
      isOwner,
      isPromptRedacted: !isOwner,
      settings: {
        ...INITIAL_ASSISTANT_SETTINGS,
        systemPrompt: effectivePrompt,
        isPromptRedacted: !isOwner,
      },
    });
  }

  const { data, error } = await client
    .from("assistant_settings")
    .select("*")
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    const effectivePrompt = isOwner
      ? DEFAULT_RUNTIME_ASSISTANT_SETTINGS.systemPrompt
      : REDACTED_PROMPT_NOTICE;

    return NextResponse.json({
      success: true,
      source: "fallback",
      isOwner,
      isPromptRedacted: !isOwner,
      settings: {
        ...INITIAL_ASSISTANT_SETTINGS,
        systemPrompt: effectivePrompt,
        isPromptRedacted: !isOwner,
      },
    });
  }


  const runtimeSettings = await loadRuntimeAssistantSettings(client);

  const effectivePrompt = isOwner
    ? runtimeSettings.systemPrompt
    : REDACTED_PROMPT_NOTICE;

  return NextResponse.json({
    success: true,
    source: "supabase",
    isOwner,
    isPromptRedacted: !isOwner,
    settings: {
      id: data.id,
      name: data.name,
      systemPrompt: effectivePrompt,
      greeting: runtimeSettings.greeting,
      storeInformation: runtimeSettings.storeInformation,
      isPromptRedacted: !isOwner,
      modelName: runtimeSettings.modelName,
      temperature: runtimeSettings.temperature,
      maxOutputTokens: runtimeSettings.maxOutputTokens,
      personalityTraits: {
        dialectFormality: runtimeSettings.personalityTraits.dialectFormality,
        englishSneakerTerms: runtimeSettings.personalityTraits.englishSneakerTerms,
        groundingEnforcement: "strict_zero_tolerance",
        conciseness: runtimeSettings.personalityTraits.conciseness,
      },
      isActive: data.is_active,
      updatedAt: data.updated_at,
    },
  });
}


export async function POST(request: Request) {

  const auth = await verifyOwnerAuthorization(request);
  if (!auth.authorized) {
    return NextResponse.json(
      { error: auth.error || "Forbidden: Owner permissions required" },
      { status: auth.status }
    );
  }


  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request payload" },
      { status: 400 }
    );
  }

  const parsed = UpdateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Settings validation failed",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const client = getSupabaseServerClient();
  if (!client) {
    return NextResponse.json(
      {
        error:
          "Database connection unconfigured. Configure Supabase credentials in .env.local to persist settings changes.",
      },
      { status: 503 }
    );
  }


  const { error: upsertErr } = await client.from("assistant_settings").upsert(
    {
      name: "default",
      system_prompt: data.systemPrompt,
      model_name: data.modelName,
      temperature: data.temperature,
      max_output_tokens: data.maxOutputTokens,
      personality_traits: {
        ...data.personalityTraits,
        greeting: data.greeting,
        storeInformation: data.storeInformation,
      } as unknown as Json,
      is_active: true,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "name" }
  );

  if (upsertErr) {
    console.error("Assistant settings update failed", upsertErr.code || "database_error");
    return NextResponse.json(
      { error: "Assistant settings could not be saved." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    message: "Assistant settings updated successfully.",
  });
}
