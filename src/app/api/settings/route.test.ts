import { describe, it, expect } from "vitest";
import { GET, POST } from "./route";

describe("API /api/settings", () => {
  it("GET returns active settings with redacted prompt for unauthenticated callers", async () => {
    const response = await GET();
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.success).toBe(true);
    expect(body.settings).toBeDefined();
    expect(body.settings.modelName).toBe("gemini-3.5-flash");
    expect(body.isPromptRedacted).toBe(true);
    expect(body.settings.systemPrompt).toContain("PROTECTED");
  });

  it("GET returns unredacted prompt when authenticated as owner", async () => {
    const req = new Request("http://localhost/api/settings", {
      headers: { "x-mock-role": "owner" },
    });
    const response = await GET(req);
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.success).toBe(true);
    expect(body.isOwner).toBe(true);
    expect(body.isPromptRedacted).toBe(false);
    expect(body.settings.systemPrompt).not.toContain("PROTECTED");
  });

  it("POST rejects unauthorized modification with 401", async () => {
    const req = new Request("http://localhost/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        modelName: "gemini-3.5-flash",
        systemPrompt: "Valid new system prompt for the assistant.",
        temperature: 0.3,
        maxOutputTokens: 1024,
        personalityTraits: {
          dialectFormality: "casual_beirut",
          englishSneakerTerms: true,
          groundingEnforcement: "strict_zero_tolerance",
          conciseness: "high",
        },
      }),
    });

    const response = await POST(req);
    expect(response.status).toBe(401);
  });

  it("POST rejects non-owner with 403", async () => {
    const req = new Request("http://localhost/api/settings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-mock-role": "customer",
      },
      body: JSON.stringify({
        modelName: "gemini-3.5-flash",
        systemPrompt: "Valid new system prompt for the assistant.",
        temperature: 0.3,
        maxOutputTokens: 1024,
        personalityTraits: {
          dialectFormality: "casual_beirut",
          englishSneakerTerms: true,
          groundingEnforcement: "strict_zero_tolerance",
          conciseness: "high",
        },
      }),
    });

    const response = await POST(req);
    expect(response.status).toBe(403);
  });

  it("POST validates malformed payload with 400 when authorized as owner", async () => {
    const req = new Request("http://localhost/api/settings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-mock-role": "owner",
      },
      body: JSON.stringify({

        modelName: "invalid-model-name",
      }),
    });

    const response = await POST(req);
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toContain("validation failed");
  });

  it("POST rejects non-allowlisted models like gpt-4o even with owner auth", async () => {
    const req = new Request("http://localhost/api/settings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-mock-role": "owner",
      },
      body: JSON.stringify({
        modelName: "gpt-4o",
        systemPrompt: "Valid new system prompt for the assistant.",
        temperature: 0.3,
        maxOutputTokens: 1024,
        personalityTraits: {
          dialectFormality: "casual_beirut",
          englishSneakerTerms: true,
          groundingEnforcement: "strict_zero_tolerance",
          conciseness: "high",
        },
      }),
    });

    const response = await POST(req);
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toContain("validation failed");
  });
});
