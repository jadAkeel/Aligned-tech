import { describe, expect, it } from "vitest";
import { POST, PUT } from "./route";
import { issueReportCapability } from "@/lib/reports/report-capability";

function createPostRequest(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/report", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

function createPutRequest(body: unknown): Request {
  return new Request("http://localhost/api/report", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("API /api/report", () => {
  describe("POST /api/report (Capability & Authorization)", () => {
    it("rejects missing conversationId", async () => {
      const response = await POST(createPostRequest({}));
      expect(response.status).toBe(400);

      const body = await response.json();
      expect(body.success).toBe(false);
    });

    it("rejects non-UUID conversationId", async () => {
      const response = await POST(createPostRequest({ conversationId: "conv_12345" }));
      expect(response.status).toBe(400);

      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.error).toContain("UUID");
    });

    it("rejects report creation when capability token is missing and caller is unauthenticated", async () => {
      const targetUuid = "a0000000-0000-4000-8000-000000000001";
      const response = await POST(createPostRequest({ conversationId: targetUuid }));

      expect(response.status).toBe(403);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.code).toBe("UNAUTHORIZED_REPORT_CREATION");
    });

    it("rejects unauthorized cross-conversation report creation (token belongs to different conversation)", async () => {
      const targetUuid = "a0000000-0000-4000-8000-000000000001";
      const attackerUuid = "b0000000-0000-4000-8000-000000000002";

      const attackerCapability = issueReportCapability(attackerUuid);


      const response = await POST(
        createPostRequest({
          conversationId: targetUuid,
          capabilityToken: attackerCapability,
        })
      );

      expect(response.status).toBe(403);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.code).toBe("UNAUTHORIZED_REPORT_CREATION");
    });

    it("rejects tampered or forged capability tokens", async () => {
      const targetUuid = "a0000000-0000-4000-8000-000000000001";
      const forgedToken = `${targetUuid}:${Date.now()}:deadbeefcafebabe`;

      const response = await POST(
        createPostRequest({
          conversationId: targetUuid,
          capabilityToken: forgedToken,
        })
      );

      expect(response.status).toBe(403);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.code).toBe("UNAUTHORIZED_REPORT_CREATION");
    });

    it("accepts valid capability token and honestly returns 503 when Supabase is unconfigured", async () => {
      const validUuid = "a0000000-0000-4000-8000-000000000001";
      const validCapability = issueReportCapability(validUuid);

      const response = await POST(
        createPostRequest({
          conversationId: validUuid,
          capabilityToken: validCapability,
        })
      );


      expect(response.status).toBe(503);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.persistence).toBe("disabled");
      expect(body.error).toContain("persistence is disabled");
    });

    it("permits authenticated owner to create reports without a capability token", async () => {
      const targetUuid = "a0000000-0000-4000-8000-000000000001";

      const response = await POST(
        createPostRequest(
          { conversationId: targetUuid },
          { "x-mock-role": "owner" }
        )
      );


      expect(response.status).toBe(503);
      const body = await response.json();
      expect(body.persistence).toBe("disabled");
    });
  });

  describe("PUT /api/report (Feedback)", () => {
    it("rejects missing token", async () => {
      const response = await PUT(createPutRequest({ rating: 5 }));
      expect(response.status).toBe(400);

      const body = await response.json();
      expect(body.success).toBe(false);
    });

    it("rejects invalid rating values", async () => {
      const belowMin = await PUT(createPutRequest({ token: "test-tok", rating: 0 }));
      const aboveMax = await PUT(createPutRequest({ token: "test-tok", rating: 6 }));
      const floatRating = await PUT(createPutRequest({ token: "test-tok", rating: 4.5 }));

      expect(belowMin.status).toBe(400);
      expect(aboveMax.status).toBe(400);
      expect(floatRating.status).toBe(400);
    });

    it("returns 404 when report token does not exist in unconfigured environment", async () => {
      const response = await PUT(
        createPutRequest({ token: "nonexistent-token", rating: 5, comment: "Great fit" })
      );

      expect(response.status).toBe(404);
      const body = await response.json();
      expect(body.success).toBe(false);
    });
  });
});
