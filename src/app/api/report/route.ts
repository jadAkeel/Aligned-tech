import { NextResponse } from "next/server";
import { z } from "zod";
import { createReportForConversation, submitReportFeedback } from "@/lib/persistence/repository";
import { enforceDistributedRateLimit, REPORT_RATE_LIMIT } from "@/lib/security/rate-limiter";
import { verifyReportCapability } from "@/lib/reports/report-capability";
import { verifyOwnerAuthorization } from "@/lib/auth/server-auth";

const CreateReportRequestSchema = z
  .object({
    conversationId: z.string().uuid("Valid conversation UUID is required to generate a report"),
    capabilityToken: z.string().trim().optional(),
  })
  .strict();

const SubmitFeedbackRequestSchema = z
  .object({
    token: z.string().trim().min(1, "Token is required"),
    rating: z.number().int().min(1, "Rating must be at least 1").max(5, "Rating cannot exceed 5"),
    comment: z.string().max(1000, "Comment cannot exceed 1000 characters").optional().default(""),
  })
  .strict();

export async function POST(request: Request) {
  const rateLimitResponse = await enforceDistributedRateLimit(request, "report_post", REPORT_RATE_LIMIT);
  if (rateLimitResponse) return rateLimitResponse;

  try {
    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { success: false, error: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    const parsed = CreateReportRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return NextResponse.json(
        { success: false, error: issue?.message || "Valid conversationId UUID is required" },
        { status: 400 }
      );
    }

    const { conversationId, capabilityToken } = parsed.data;


    const isCapabilityValid = verifyReportCapability(capabilityToken, conversationId);
    if (!isCapabilityValid) {
      const auth = await verifyOwnerAuthorization(request);
      if (!auth.authorized) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Unauthorized: Report generation requires a valid server-issued capability token bound to this conversation, or owner authorization.",
            code: "UNAUTHORIZED_REPORT_CREATION",
          },
          { status: 403 }
        );
      }
    }

    const reportResult = await createReportForConversation(conversationId);

    if (!reportResult.success) {
      const status = reportResult.persistence === "disabled" ? 503 : 404;
      return NextResponse.json(
        {
          success: false,
          error: reportResult.error || "Failed to generate report",
          persistence: reportResult.persistence,
        },
        { status }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        token: reportResult.token,
        url: reportResult.url,
        conversationId: reportResult.conversationId,
        averageAccuracy: reportResult.averageAccuracy,
        averageHallucinationRisk: reportResult.averageHallucinationRisk,
      },
      meta: {
        persistence: "enabled",
      },
    });
  } catch (error) {
    console.error("API /api/report error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error generating report token" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const rateLimitResponse = await enforceDistributedRateLimit(request, "report_put", REPORT_RATE_LIMIT);
  if (rateLimitResponse) return rateLimitResponse;

  try {
    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { success: false, error: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    const parsed = SubmitFeedbackRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return NextResponse.json(
        { success: false, error: issue?.message || "Invalid feedback parameters" },
        { status: 400 }
      );
    }

    const { token, rating, comment } = parsed.data;
    const feedbackResult = await submitReportFeedback({ token, rating, comment });

    if (!feedbackResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: feedbackResult.error || "Report not found, revoked, expired, or unconfigured",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("API /api/report feedback error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error submitting feedback" },
      { status: 500 }
    );
  }
}
