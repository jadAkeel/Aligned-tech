import { NextResponse } from "next/server";
import { evaluateRuntimeReadiness } from "@/lib/config/runtime-readiness";

export const dynamic = "force-dynamic";

export async function GET() {
  const readiness = evaluateRuntimeReadiness();

  return NextResponse.json(
    {
      status: readiness.ready ? "ready" : "configuration_required",
      services: readiness.services,
    },
    {
      status: readiness.ready ? 200 : 503,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
