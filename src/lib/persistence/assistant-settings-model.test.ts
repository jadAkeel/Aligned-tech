import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import {
  DEFAULT_RUNTIME_ASSISTANT_SETTINGS,
  loadRuntimeAssistantSettings,
} from "./assistant-settings-repository";

function settingsClient(modelName: string): SupabaseClient<Database> {
  const row = {
    system_prompt: DEFAULT_RUNTIME_ASSISTANT_SETTINGS.systemPrompt,
    model_name: modelName,
    temperature: 0.2,
    max_output_tokens: 1024,
    personality_traits: {},
  };
  const builder: Record<string, unknown> = {};
  builder.eq = () => builder;
  builder.order = () => builder;
  builder.limit = () => builder;
  builder.maybeSingle = async () => ({ data: row, error: null });

  return {
    from: () => ({ select: () => builder }),
  } as unknown as SupabaseClient<Database>;
}

describe("production model resolution", () => {
  it("keeps the configured gemini-3.6-flash production model instead of silently replacing it", async () => {
    const settings = await loadRuntimeAssistantSettings(settingsClient("gemini-3.6-flash"));

    expect(settings.source).toBe("supabase");
    expect(settings.modelName).toBe("gemini-3.6-flash");
  });

  it("keeps the legacy gemini-3.5-flash model supported", async () => {
    const settings = await loadRuntimeAssistantSettings(settingsClient("gemini-3.5-flash"));

    expect(settings.modelName).toBe("gemini-3.5-flash");
  });

  it("falls back to defaults for unknown models", async () => {
    const settings = await loadRuntimeAssistantSettings(settingsClient("gemini-9-ultra"));

    expect(settings.modelName).toBe(DEFAULT_RUNTIME_ASSISTANT_SETTINGS.modelName);
  });
});
