import { describe, it, expect, beforeEach } from "vitest";
import {
  checkRateLimit,
  enforceDistributedRateLimit,
  enforceRateLimit,
  resetRateLimitStoreForTesting,
  setRateLimitOverrideForTesting,
} from "./rate-limiter";
import {
  resetSupabaseServerClientForTesting,
  setSupabaseServerClientOverrideForTesting,
} from "@/lib/supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

describe("Rate Limiter", () => {
  beforeEach(() => {
    resetRateLimitStoreForTesting();
    setRateLimitOverrideForTesting(null);
    resetSupabaseServerClientForTesting();
  });

  it("permits requests within allowed limit", () => {
    const config = { maxRequests: 3, windowMs: 10_000 };

    const first = checkRateLimit("ip:1.2.3.4", config);
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(2);

    const second = checkRateLimit("ip:1.2.3.4", config);
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(1);

    const third = checkRateLimit("ip:1.2.3.4", config);
    expect(third.allowed).toBe(true);
    expect(third.remaining).toBe(0);
  });

  it("throttles requests when limit is exceeded", () => {
    const config = { maxRequests: 2, windowMs: 10_000 };

    checkRateLimit("ip:5.6.7.8", config);
    checkRateLimit("ip:5.6.7.8", config);

    const throttled = checkRateLimit("ip:5.6.7.8", config);
    expect(throttled.allowed).toBe(false);
    expect(throttled.remaining).toBe(0);
    expect(throttled.resetMs).toBeGreaterThan(0);
  });

  it("enforceRateLimit returns null when allowed and 429 when throttled", async () => {
    const config = { maxRequests: 1, windowMs: 5_000 };
    const req = new Request("http://localhost/api/chat", {
      headers: { "x-forwarded-for": "192.168.1.50" },
    });

    const firstRes = enforceRateLimit(req, "chat", config);
    expect(firstRes).toBeNull();

    const secondRes = enforceRateLimit(req, "chat", config);
    expect(secondRes).not.toBeNull();
    expect(secondRes?.status).toBe(429);
    expect(secondRes?.headers.get("Retry-After")).toBeDefined();
    expect(secondRes?.headers.get("X-RateLimit-Remaining")).toBe("0");

    const body = await secondRes?.json();
    expect(body.code).toBe("RATE_LIMIT_EXCEEDED");
  });

  it("fails closed when the configured distributed limiter is unavailable", async () => {
    setSupabaseServerClientOverrideForTesting({
      rpc: async () => ({ data: null, error: { message: "database unavailable" } }),
    } as unknown as SupabaseClient<Database>);

    const response = await enforceDistributedRateLimit(
      new Request("http://localhost/api/chat"),
      "chat",
      { maxRequests: 10, windowMs: 60_000 }
    );

    expect(response?.status).toBe(503);
    expect(response?.headers.get("Retry-After")).toBe("5");
    await expect(response?.json()).resolves.toMatchObject({ code: "RATE_LIMIT_UNAVAILABLE" });
  });
});
