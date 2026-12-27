import { NextResponse } from "next/server";
import { evaluateRuntimeReadiness } from "@/lib/config/runtime-readiness";
import { getSupabaseServerClient } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

const DATABASE_PROBE_TIMEOUT_MS = 5_000;

async function isDatabaseReachable(): Promise<boolean> {
  try {
    const client = getSupabaseServerClient();
    if (!client) return false;
    const { error } = await client
      .from("products")
      .select("id")
      .limit(1)
      .abortSignal(AbortSignal.timeout(DATABASE_PROBE_TIMEOUT_MS));
    return !error;
  } catch {
    return false;
  }
}

export async function GET() {
  const { ready: configured, services } = evaluateRuntimeReadiness();
  const supabase = services.supabase && (await isDatabaseReachable());
  const ready = configured && supabase;
  const status = ready ? "ready" : configured ? "database_unavailable" : "configuration_required";

  return NextResponse.json(
    {
      status,
      services: { ...services, supabase },
    },
    {
      status: ready ? 200 : 503,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
