import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  resetSupabaseServerClientForTesting,
  setSupabaseServerClientOverrideForTesting,
} from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/types";
import { GET } from "./route";

function mockDatabase(probe: () => Promise<{ error: { message: string } | null }>) {
  setSupabaseServerClientOverrideForTesting({
    from: () => ({ select: () => ({ limit: () => ({ abortSignal: probe }) }) }),
  } as unknown as SupabaseClient<Database>);
}

describe("GET /api/health", () => {
  beforeEach(() => {
    vi.stubEnv("GEMINI_API_KEY", "gemini-test-key-with-safe-minimum-length");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-test-key-with-safe-minimum-length");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-test-key-with-safe-minimum-length");
    vi.stubEnv("REPORT_TOKEN_SECRET", "report-secret-with-at-least-thirty-two-characters");
    vi.stubEnv("APP_BASE_URL", "https://kicksguide.example");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetSupabaseServerClientForTesting();
  });

  it("reports ready when configuration is complete and the database answers", async () => {
    mockDatabase(async () => ({ error: null }));
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      status: "ready",
      services: { gemini: true, supabase: true, reportTokens: true, appUrl: true },
    });
  });

  it.each([
    ["returns an error", async () => ({ error: { message: "getaddrinfo ENOTFOUND private-host" } })],
    ["throws", async () => { throw new Error("private-host"); }],
  ])("reports the database as unavailable when the probe %s", async (_case, probe) => {
    mockDatabase(probe);
    const res = await GET();
    const body = await res.text();
    expect(res.status).toBe(503);
    expect(JSON.parse(body)).toMatchObject({
      status: "database_unavailable",
      services: { gemini: true, supabase: false },
    });
    expect(body).not.toContain("private-host");
  });

  it("reports missing configuration", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    mockDatabase(async () => ({ error: null }));
    const res = await GET();
    expect(res.status).toBe(503);
    expect((await res.json()).status).toBe("configuration_required");
  });
});
