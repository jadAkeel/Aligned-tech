import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { CookieOptions } from "@supabase/ssr";
import type { Database } from "@/lib/supabase/types";
import { AUTH_RATE_LIMIT, enforceDistributedRateLimit } from "@/lib/security/rate-limiter";

const LoginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(256),
}).strict();

type PendingCookie = { name: string; value: string; options: CookieOptions };

export async function POST(request: Request) {
  const rateLimitResponse = await enforceDistributedRateLimit(request, "owner_login", AUTH_RATE_LIMIT);
  if (rateLimitResponse) return rateLimitResponse;

  const requestOrigin = request.headers.get("origin");
  if (requestOrigin && requestOrigin !== new URL(request.url).origin) {
    return NextResponse.json({ success: false, error: "Invalid request origin." }, { status: 403 });
  }

  const parsed = LoginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Invalid email or password." }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url?.startsWith("http") || !anonKey) {
    return NextResponse.json(
      { success: false, error: "Owner authentication is temporarily unavailable." },
      { status: 503 }
    );
  }

  const pendingCookies: PendingCookie[] = [];
  const responseHeaders: Record<string, string> = {};
  const supabase = createServerClient<Database>(url, anonKey, {
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    },
    cookies: {
      getAll: () => [],
      setAll: (cookiesToSet, headersToSet) => {
        pendingCookies.push(...cookiesToSet);
        Object.assign(responseHeaders, headersToSet);
      },
    },
  });

  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.session || !data.user) {
    return NextResponse.json({ success: false, error: "Invalid email or password." }, { status: 401 });
  }

  if (data.user.app_metadata?.role !== "owner") {
    await supabase.auth.signOut();
    return NextResponse.json(
      { success: false, error: "Owner permissions are required." },
      { status: 403 }
    );
  }

  const response = NextResponse.json({ success: true });
  pendingCookies.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, {
      ...options,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });
  });
  Object.entries(responseHeaders).forEach(([key, value]) => response.headers.set(key, value));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
