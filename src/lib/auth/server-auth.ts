import { headers } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getSupabaseServerClient } from "../supabase/client";
import type { Database } from "../supabase/types";

export interface AuthVerificationResult {
  authorized: boolean;
  status: 200 | 401 | 403;
  error?: string;
  user?: User;
}

type AuthOverrideFn = (request?: Request) => AuthVerificationResult | null | undefined;
let testAuthOverride: AuthOverrideFn | null = null;


export function setAuthOverrideForTesting(override: AuthOverrideFn | null): void {
  testAuthOverride = override;
}


export function extractAuthToken(reqHeaders: Headers): string | null {
  const authHeader = reqHeaders.get("authorization") || reqHeaders.get("Authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }
  return null;
}

function parseCookieHeader(cookieHeader: string): Array<{ name: string; value: string }> {
  return cookieHeader
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const separator = part.indexOf("=");
      if (separator < 1) return null;
      const name = part.slice(0, separator).trim();
      const rawValue = part.slice(separator + 1);
      try {
        return { name, value: decodeURIComponent(rawValue) };
      } catch {
        return { name, value: rawValue };
      }
    })
    .filter((cookie): cookie is { name: string; value: string } => Boolean(cookie));
}

function getSupabaseCookieAuthClient(cookieHeader: string): SupabaseClient<Database> | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url?.startsWith("http") || !anonKey) return null;

  return createServerClient<Database>(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    },
    cookies: {
      getAll: () => parseCookieHeader(cookieHeader),
    },
  });
}


export async function verifyOwnerAuthorization(
  request?: Request,
  clientOverride?: SupabaseClient<Database> | null
): Promise<AuthVerificationResult> {

  if (testAuthOverride) {
    const overrideResult = testAuthOverride(request);
    if (overrideResult) {
      return overrideResult;
    }
  }


  let reqHeaders: Headers;
  if (request) {
    reqHeaders = request.headers;

    const origin = reqHeaders.get("origin");
    if (
      origin &&
      !["GET", "HEAD", "OPTIONS"].includes(request.method.toUpperCase()) &&
      origin !== new URL(request.url).origin
    ) {
      return {
        authorized: false,
        status: 403,
        error: "Forbidden: Invalid request origin.",
      };
    }
  } else {
    try {
      const headerStore = await headers();
      reqHeaders = headerStore;
    } catch {
      reqHeaders = new Headers();
    }
  }


  const token = extractAuthToken(reqHeaders);
  const cookieHeader = reqHeaders.get("cookie") || "";


  const devRoleHeader = reqHeaders.get("x-mock-role");
  if (devRoleHeader && process.env.NODE_ENV === "test") {
    if (devRoleHeader === "owner") {
      return {
        authorized: true,
        status: 200,
        user: {
          id: "dev-owner-id",
          email: "owner@kicksguide.com",
          app_metadata: { role: "owner" },
          user_metadata: {},
          aud: "authenticated",
          created_at: new Date().toISOString(),
        } as User,
      };
    } else if (devRoleHeader === "customer" || devRoleHeader === "non-owner") {
      return {
        authorized: false,
        status: 403,
        error: "Forbidden: Owner permissions required for this action.",
      };
    }
  }

  if (!token && !cookieHeader) {
    return {
      authorized: false,
      status: 401,
      error: "Unauthorized: Missing authentication token. Please log in as boutique owner.",
    };
  }

  const client = clientOverride !== undefined
    ? clientOverride
    : token
      ? getSupabaseServerClient()
      : getSupabaseCookieAuthClient(cookieHeader);
  if (!client) {
    return {
      authorized: false,
      status: 401,
      error: "Authentication service unavailable: Supabase credentials unconfigured.",
    };
  }

  try {
    const { data, error } = token
      ? await client.auth.getUser(token)
      : await client.auth.getUser();

    if (error || !data.user) {
      return {
        authorized: false,
        status: 401,
        error: "Unauthorized: Invalid or expired authentication session.",
      };
    }

    const user = data.user;
    const role = user.app_metadata?.role;

    if (role !== "owner") {
      return {
        authorized: false,
        status: 403,
        error: "Forbidden: You do not possess owner privileges for store management.",
        user,
      };
    }

    return {
      authorized: true,
      status: 200,
      user,
    };
  } catch {
    return {
      authorized: false,
      status: 401,
      error: "Authentication service unavailable.",
    };
  }
}
