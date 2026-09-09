/**
 * Monotonic latency telemetry for the recommendation pipeline and chat route.
 *
 * - Uses a monotonic clock (`performance.now()` when available) so wall-clock
 *   adjustments do not corrupt stage timings.
 * - Never records message text, API keys, or other sensitive payloads.
 * - All stage durations are in milliseconds and are informational only;
 *   tests must assert structure (presence / finiteness), never exact values.
 */

export type PipelineStageName =
  | "deterministicParse"
  | "semanticIntent"
  | "candidateRetrieval"
  | "mainGeneration"
  | "validation"
  | "regeneration"
  | "evaluation";

export type RouteStageName =
  | "rateLimit"
  | "context"
  | "catalogue"
  | "settings"
  | "pipeline"
  | "persistence";

export type StageTimings = Partial<Record<PipelineStageName | RouteStageName, number>>;

/** Monotonic "now" in milliseconds. Prefers performance.now() (monotonic). */
export function nowMs(): number {
  try {
    if (typeof performance !== "undefined" && typeof performance.now === "function") {
      return performance.now();
    }
  } catch {
    // Fall through to Date.now() below.
  }
  return Date.now();
}

/** Elapsed milliseconds between two nowMs() readings. Never negative. */
export function elapsedMs(start: number, end: number): number {
  const delta = end - start;
  return Number.isFinite(delta) && delta >= 0 ? delta : 0;
}

/** Create a lightweight stage timer bound to a single request/pipeline run. */
export function createStageTimer() {
  const timings: StageTimings = {};
  const starts = new Map<string, number>();

  return {
    start(stage: PipelineStageName | RouteStageName): void {
      starts.set(stage, nowMs());
    },
    end(stage: PipelineStageName | RouteStageName): void {
      const startedAt = starts.get(stage);
      if (startedAt === undefined) return;
      timings[stage] = elapsedMs(startedAt, nowMs());
      starts.delete(stage);
    },
    /** Directly record a pre-measured duration (clamped to >= 0). */
    record(stage: PipelineStageName | RouteStageName, durationMs: number): void {
      timings[stage] =
        Number.isFinite(durationMs) && durationMs >= 0 ? durationMs : 0;
    },
    timings(): StageTimings {
      return { ...timings };
    },
  };
}

export type StageTimer = ReturnType<typeof createStageTimer>;

export interface BenchmarkSummary {
  count: number;
  mean: number;
  p50: number;
  p95: number;
  p99: number | null;
  min: number;
  max: number;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const rank = Math.ceil((p / 100) * sorted.length) - 1;
  const index = Math.min(Math.max(rank, 0), sorted.length - 1);
  return sorted[index];
}

/** Summarize latency samples. p99 is null when the sample is too small (< 10). */
export function summarizeLatencySamples(samples: number[]): BenchmarkSummary {
  const clean = samples.filter(
    (value) => Number.isFinite(value) && value >= 0,
  );
  const sorted = [...clean].sort((a, b) => a - b);
  const count = sorted.length;
  if (count === 0) {
    return { count: 0, mean: 0, p50: 0, p95: 0, p99: null, min: 0, max: 0 };
  }
  const sum = sorted.reduce((total, value) => total + value, 0);
  return {
    count,
    mean: sum / count,
    p50: percentile(sorted, 50),
    p95: percentile(sorted, 95),
    p99: count >= 10 ? percentile(sorted, 99) : null,
    min: sorted[0],
    max: sorted[sorted.length - 1],
  };
}

/** Structured, redacted telemetry event for the chat route (no message text). */
export interface ChatRouteTelemetryEvent {
  event: "chat_route_telemetry";
  routeLatencyMs: number;
  pipelineLatencyMs: number;
  stages: StageTimings;
  catalogueSource: string;
  settingsSource: string;
  persistence: string;
  persisted: boolean;
  status: number;
  semanticExecuted: boolean;
  mainAttempts: number;
  regenerated: boolean;
  fastPathUsed: boolean;
  fastPathReason: string | null;
  providerCode: string | null;
}
