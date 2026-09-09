import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  verifyOwnerAuthorization,
  setAuthOverrideForTesting,
} from "./server-auth";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../supabase/types";

describe("verifyOwnerAuthorization", () => {
  beforeEach(() => {
    setAuthOverrideForTesting(null);
  });

  it("returns 401 when Authorization header is missing", async () => {
    const req = new Request("http://localhost:3000/api/catalog/products", {
      method: "POST",
    });

    const result = await verifyOwnerAuthorization(req);
    expect(result.authorized).toBe(false);
    expect(result.status).toBe(401);
    expect(result.error).toContain("Missing authentication token");
  });

  it("returns 401 when Supabase returns an auth error", async () => {
    const req = new Request("http://localhost:3000/api/catalog/products", {
      method: "POST",
      headers: {
        Authorization: "Bearer invalid-token-xyz",
      },
    });

    const mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: null },
          error: { message: "Invalid JWT signature" },
        }),
      },
    } as unknown as SupabaseClient<Database>;

    const result = await verifyOwnerAuthorization(req, mockSupabase);
    expect(result.authorized).toBe(false);
    expect(result.status).toBe(401);
    expect(result.error).toContain("Invalid or expired authentication session");
  });

  it("returns 403 when authenticated user has no owner role", async () => {
    const req = new Request("http://localhost:3000/api/catalog/products", {
      method: "POST",
      headers: {
        Authorization: "Bearer customer-token-123",
      },
    });

    const mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: {
            user: {
              id: "usr-regular-1",
              email: "shopper@gmail.com",
              app_metadata: { role: "customer" },
            },
          },
          error: null,
        }),
      },
    } as unknown as SupabaseClient<Database>;

    const result = await verifyOwnerAuthorization(req, mockSupabase);
    expect(result.authorized).toBe(false);
    expect(result.status).toBe(403);
    expect(result.error).toContain("Forbidden: You do not possess owner privileges");
  });

  it("returns 200 when authenticated user has app_metadata.role === 'owner'", async () => {
    const req = new Request("http://localhost:3000/api/catalog/products", {
      method: "POST",
      headers: {
        Authorization: "Bearer valid-owner-jwt",
      },
    });

    const mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: {
            user: {
              id: "usr-owner-1",
              email: "owner@kicksguide.com",
              app_metadata: { role: "owner" },
            },
          },
          error: null,
        }),
      },
    } as unknown as SupabaseClient<Database>;

    const result = await verifyOwnerAuthorization(req, mockSupabase);
    expect(result.authorized).toBe(true);
    expect(result.status).toBe(200);
    expect(result.user?.email).toBe("owner@kicksguide.com");
  });

  it("validates an owner session supplied through secure cookies", async () => {
    const req = new Request("http://localhost:3000/api/dashboard/conversations", {
      headers: { Cookie: "sb-project-auth-token=encoded-session" },
    });
    const mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: {
            user: {
              id: "usr-owner-cookie",
              email: "owner@kicksguide.com",
              app_metadata: { role: "owner" },
            },
          },
          error: null,
        }),
      },
    } as unknown as SupabaseClient<Database>;

    const result = await verifyOwnerAuthorization(req, mockSupabase);
    expect(result.authorized).toBe(true);
    expect(mockSupabase.auth.getUser).toHaveBeenCalledWith();
  });

  it("rejects cross-origin state changes even with an owner token", async () => {
    const req = new Request("https://kicksguide.example/api/settings", {
      method: "POST",
      headers: {
        Origin: "https://attacker.example",
        Authorization: "Bearer valid-owner-jwt",
      },
    });

    const result = await verifyOwnerAuthorization(req);
    expect(result.authorized).toBe(false);
    expect(result.status).toBe(403);
    expect(result.error).toContain("Invalid request origin");
  });

  it("respects development mock header in non-production environment", async () => {
    const reqOwner = new Request("http://localhost:3000/api/catalog/products", {
      method: "POST",
      headers: {
        "x-mock-role": "owner",
      },
    });

    const ownerRes = await verifyOwnerAuthorization(reqOwner);
    expect(ownerRes.authorized).toBe(true);
    expect(ownerRes.status).toBe(200);

    const reqCustomer = new Request("http://localhost:3000/api/catalog/products", {
      method: "POST",
      headers: {
        "x-mock-role": "customer",
      },
    });

    const custRes = await verifyOwnerAuthorization(reqCustomer);
    expect(custRes.authorized).toBe(false);
    expect(custRes.status).toBe(403);
  });
});
