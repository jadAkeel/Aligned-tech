import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { CookieOptions } from "@supabase/ssr";
import type { Database } from "@/lib/supabase/types";

type PendingCookie = { name: string; value: string; options: CookieOptions };

export async function POST(request: NextRequest) {
  const requestOrigin = request.headers.get("origin");
  if (requestOrigin && requestOrigin !== request.nextUrl.origin) {
    return NextResponse.json({ success: false, error: "Invalid request origin." }, { status: 403 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url?.startsWith("http") || !anonKey) {
    return NextResponse.json({ success: false, error: "Authentication is unavailable." }, { status: 503 });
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
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headersToSet) => {
        pendingCookies.push(...cookiesToSet);
        Object.assign(responseHeaders, headersToSet);
      },
    },
  });

  await supabase.auth.signOut();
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
