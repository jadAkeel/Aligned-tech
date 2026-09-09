import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { getSupabaseServerClient } from "@/lib/supabase/client";

export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
}

interface RateLimitRecord {
  timestamps: number[];
}


const rateLimitStore = new Map<string, RateLimitRecord>();


if (typeof setInterval !== "undefined") {
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, record] of rateLimitStore.entries()) {
      record.timestamps = record.timestamps.filter((ts) => now - ts < 300_000);
      if (record.timestamps.length === 0) {
        rateLimitStore.delete(key);
      }
    }
  }, 300_000);
  if (timer.unref) {
    timer.unref();
  }
}

export interface RateLimitStatus {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetMs: number;
}

let testingOverride: ((key: string) => RateLimitStatus | null) | null = null;

export function setRateLimitOverrideForTesting(
  fn: ((key: string) => RateLimitStatus | null) | null
): void {
  testingOverride = fn;
}

export function resetRateLimitStoreForTesting(): void {
  rateLimitStore.clear();
}


export function getClientIp(request: Request): string {
  const vercelForwarded = request.headers.get("x-vercel-forwarded-for");
  if (vercelForwarded) {
    const first = vercelForwarded.split(",")[0].trim();
    if (first) return first;
  }

  const realIp = request.headers.get("x-real-ip");
  if (realIp && realIp.trim()) {
    return realIp.trim();
  }

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0].trim();
    if (first) return first;
  }

  return "127.0.0.1";
}


export function checkRateLimit(
  key: string,
  config: RateLimitConfig
): RateLimitStatus {
  if (testingOverride) {
    const override = testingOverride(key);
    if (override) return override;
  }

  const now = Date.now();
  const windowStart = now - config.windowMs;

  const record = rateLimitStore.get(key) || { timestamps: [] };
  const validTimestamps = record.timestamps.filter((ts) => ts > windowStart);

  if (validTimestamps.length >= config.maxRequests) {
    const oldestTimestamp = validTimestamps[0];
    const resetMs = Math.max(0, oldestTimestamp + config.windowMs - now);

    return {
      allowed: false,
      limit: config.maxRequests,
      remaining: 0,
      resetMs,
    };
  }

  validTimestamps.push(now);
  rateLimitStore.set(key, { timestamps: validTimestamps });

  return {
    allowed: true,
    limit: config.maxRequests,
    remaining: config.maxRequests - validTimestamps.length,
    resetMs: config.windowMs,
  };
}


export const CHAT_RATE_LIMIT: RateLimitConfig = {
  maxRequests: 20,
  windowMs: 60_000,
};

export const REPORT_RATE_LIMIT: RateLimitConfig = {
  maxRequests: 15,
  windowMs: 60_000,
};

export const IMAGE_ANALYSIS_RATE_LIMIT: RateLimitConfig = {
  maxRequests: 10,
  windowMs: 60_000,
};

export const CATALOG_RATE_LIMIT: RateLimitConfig = {
  maxRequests: 60,
  windowMs: 60_000,
};

export const SETTINGS_RATE_LIMIT: RateLimitConfig = {
  maxRequests: 30,
  windowMs: 60_000,
};

export const DASHBOARD_RATE_LIMIT: RateLimitConfig = {
  maxRequests: 30,
  windowMs: 60_000,
};

export const AUTH_RATE_LIMIT: RateLimitConfig = {
  maxRequests: 5,
  windowMs: 15 * 60_000,
};


export function enforceRateLimit(
  request: Request,
  routePrefix: string,
  config: RateLimitConfig
): NextResponse | null {
  const ip = getClientIp(request);
  const key = `${routePrefix}:${ip}`;
  const status = checkRateLimit(key, config);

  if (!status.allowed) {
    const retryAfterSec = Math.ceil(status.resetMs / 1000);
    return NextResponse.json(
      {
        error: "Rate limit exceeded. Too many requests. Please wait a moment before trying again.",
        code: "RATE_LIMIT_EXCEEDED",
        retryAfterSeconds: retryAfterSec,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfterSec),
          "X-RateLimit-Limit": String(status.limit),
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": String(Math.ceil((Date.now() + status.resetMs) / 1000)),
        },
      }
    );
  }

  return null;
}


export async function enforceDistributedRateLimit(
  request: Request,
  routePrefix: string,
  config: RateLimitConfig
): Promise<NextResponse | null> {
  const client = getSupabaseServerClient();
  if (!client || typeof client.rpc !== "function") {
    return enforceRateLimit(request, routePrefix, config);
  }

  const rawKey = `${routePrefix}:${getClientIp(request)}`;
  const keyHash = createHash("sha256").update(rawKey).digest("hex");

  const { data, error } = await client.rpc("consume_api_rate_limit", {
    p_key_hash: keyHash,
    p_limit: config.maxRequests,
    p_window_ms: config.windowMs,
  });

  if (error || !data?.[0]) {
    return NextResponse.json(
      {
        error: "Request protection is temporarily unavailable. Please retry shortly.",
        code: "RATE_LIMIT_UNAVAILABLE",
        retryAfterSeconds: 5,
      },
      {
        status: 503,
        headers: {
          "Retry-After": "5",
          "Cache-Control": "no-store",
        },
      }
    );
  }

  const status: RateLimitStatus = {
    allowed: data[0].allowed,
    limit: config.maxRequests,
    remaining: data[0].remaining,
    resetMs: data[0].reset_ms,
  };

  if (status.allowed) return null;

  const retryAfterSec = Math.max(1, Math.ceil(status.resetMs / 1000));
  return NextResponse.json(
    {
      error: "Rate limit exceeded. Too many requests. Please wait a moment before trying again.",
      code: "RATE_LIMIT_EXCEEDED",
      retryAfterSeconds: retryAfterSec,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSec),
        "X-RateLimit-Limit": String(status.limit),
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": String(Math.ceil((Date.now() + status.resetMs) / 1000)),
      },
    }
  );
}
