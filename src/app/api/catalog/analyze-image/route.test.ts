import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST } from "./route";
import { setAuthOverrideForTesting } from "@/lib/auth/server-auth";

describe("POST /api/catalog/analyze-image", () => {
  beforeEach(() => {
    setAuthOverrideForTesting(() => ({ authorized: true, status: 200 }));
  });

  afterEach(() => {
    setAuthOverrideForTesting(null);
  });

  it("rejects invalid JSON request body", async () => {
    const req = new Request("http://localhost:3000/api/catalog/analyze-image", {
      method: "POST",
      body: "not-json",
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.success).toBe(false);
  });

  it("rejects missing productId", async () => {
    const req = new Request("http://localhost:3000/api/catalog/analyze-image", {
      method: "POST",
      body: JSON.stringify({}),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.success).toBe(false);
  });

  it("returns 404 for unknown product", async () => {
    const req = new Request("http://localhost:3000/api/catalog/analyze-image", {
      method: "POST",
      body: JSON.stringify({ productId: "non_existent_shoe_999" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.success).toBe(false);
  });

  it("returns visual analysis result for known catalogue product", async () => {
    const req = new Request("http://localhost:3000/api/catalog/analyze-image", {
      method: "POST",
      body: JSON.stringify({ productId: "prod_pace_one" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.productId).toBe("prod_pace_one");
    expect(body.data.primaryColor).toBeTruthy();
    expect(body.data.confidence).toBeGreaterThan(0.5);
    expect(body.data.styleTags.length).toBeGreaterThan(0);
  });
});
