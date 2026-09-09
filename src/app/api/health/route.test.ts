import { describe, expect, it } from "vitest";
import { GET } from "./route";

describe("GET /api/health", () => {
  it("returns a structured health response without leaking raw secrets", async () => {
    const res = await GET();
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const data = await res.json();
    expect(["ready", "configuration_required"]).toContain(data.status);
    expect(data.services).toBeDefined();
    expect(typeof data.services.gemini).toBe("boolean");
    expect(typeof data.services.supabase).toBe("boolean");
    expect(typeof data.services.reportTokens).toBe("boolean");
    expect(typeof data.services.appUrl).toBe("boolean");
  });
});
