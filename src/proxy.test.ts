import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

type CookieAdapter = {
  setAll: (
    cookies: Array<{ name: string; value: string; options: object }>,
    headers: Record<string, string>
  ) => void;
};

const auth = vi.hoisted(() => ({ role: "owner" as string | null, calls: 0 }));

vi.mock("@supabase/ssr", () => ({
  createServerClient: (_url: string, _key: string, options: { cookies: CookieAdapter }) => ({
    auth: {
      getUser: async () => {
        auth.calls += 1;
        options.cookies.setAll([{ name: "sb-test-auth-token", value: "refreshed", options: {} }], {});
        return auth.role
          ? { data: { user: { app_metadata: { role: auth.role } } }, error: null }
          : { data: { user: null }, error: { message: "expired" } };
      },
    },
  }),
}));

import { proxy } from "./proxy";

const request = (path: string, cookie?: string) =>
  new NextRequest(`https://kicksguide.example${path}`, { headers: cookie ? { cookie } : {} });

describe("owner session proxy", () => {
  beforeEach(() => {
    auth.role = "owner";
    auth.calls = 0;
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each(["/dashboard", "/api/dashboard/conversations"])(
    "saves the refreshed owner session on %s",
    async (path) => {
      const response = await proxy(request(path, "sb-test-auth-token=old"));
      expect(response.headers.get("location")).toBeNull();
      expect(response.cookies.get("sb-test-auth-token")).toMatchObject({
        value: "refreshed",
        httpOnly: true,
      });
    }
  );

  it("redirects non-owners away from the dashboard", async () => {
    auth.role = "customer";
    const response = await proxy(request("/dashboard", "sb-test-auth-token=old"));
    expect(response.headers.get("location")).toBe("https://kicksguide.example/login");
  });

  it("leaves API authorization to the route instead of redirecting", async () => {
    auth.role = null;
    const response = await proxy(request("/api/settings", "sb-test-auth-token=old"));
    expect(response.headers.get("location")).toBeNull();
  });

  it("skips the auth lookup for public API visitors", async () => {
    await proxy(request("/api/catalog/products"));
    expect(auth.calls).toBe(0);
  });
});
