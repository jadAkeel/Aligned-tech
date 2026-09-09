import { describe, expect, it } from "vitest";
import { evaluateRuntimeReadiness } from "./runtime-readiness";

const configuredEnvironment = {
  GEMINI_API_KEY: "gemini-test-key-with-safe-minimum-length",
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-test-key-with-safe-minimum-length",
  SUPABASE_SERVICE_ROLE_KEY: "service-role-test-key-with-safe-minimum-length",
  REPORT_TOKEN_SECRET: "report-secret-with-at-least-thirty-two-characters",
  APP_BASE_URL: "https://kicksguide.example",
};

describe("Runtime readiness", () => {
  it("reports ready only when every production service is configured", () => {
    expect(evaluateRuntimeReadiness(configuredEnvironment)).toEqual({
      ready: true,
      services: {
        gemini: true,
        supabase: true,
        reportTokens: true,
        appUrl: true,
      },
    });
  });

  it("reports individual missing or invalid configuration without exposing values", () => {
    const readiness = evaluateRuntimeReadiness({
      ...configuredEnvironment,
      GEMINI_API_KEY: "",
      NEXT_PUBLIC_SUPABASE_URL: "not-a-url",
      REPORT_TOKEN_SECRET: "too-short",
    });

    expect(readiness.ready).toBe(false);
    expect(readiness.services).toEqual({
      gemini: false,
      supabase: false,
      reportTokens: false,
      appUrl: true,
    });
    expect(JSON.stringify(readiness)).not.toContain("service-role-test-key");
  });
});
