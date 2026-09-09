import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import {
  DEFAULT_RUNTIME_ASSISTANT_SETTINGS,
  loadRuntimeAssistantSettings,
} from "./assistant-settings-repository";

function settingsClient(greeting: string): SupabaseClient<Database> {
  const row = {
    system_prompt: DEFAULT_RUNTIME_ASSISTANT_SETTINGS.systemPrompt,
    model_name: DEFAULT_RUNTIME_ASSISTANT_SETTINGS.modelName,
    temperature: 0.2,
    max_output_tokens: 1024,
    personality_traits: { greeting },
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

describe("runtime concierge greeting", () => {
  it("starts progressive collection with one field only", () => {
    const greeting = DEFAULT_RUNTIME_ASSISTANT_SETTINGS.greeting;

    expect(greeting).toBe("Ahla! La shu baddak el sneakers?");
    expect((greeting.match(/\?/g) ?? [])).toHaveLength(1);
    expect(greeting).not.toMatch(/\bsize\b|\bbudget\b|\bmen\b|\bwomen\b/i);
  });

  it("replaces the legacy three-field database greeting at runtime", async () => {
    const settings = await loadRuntimeAssistantSettings(settingsClient(
      "Ahla! 2elle la shu baddak el sneakers, shu el EU size, w 2addeh el budget.",
    ));

    expect(settings.source).toBe("supabase");
    expect(settings.greeting).toBe(DEFAULT_RUNTIME_ASSISTANT_SETTINGS.greeting);
  });

  it("preserves a safe owner greeting that asks only one profile field", async () => {
    const greeting = "Ahla fik! La shu baddak el sneakers?";
    const settings = await loadRuntimeAssistantSettings(settingsClient(greeting));

    expect(settings.greeting).toBe(greeting);
  });
});
