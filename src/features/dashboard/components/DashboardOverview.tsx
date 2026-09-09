"use client";

import type { DashboardOverviewMetrics } from "../dashboard-data";

interface DashboardOverviewProps {
  metrics: DashboardOverviewMetrics | null;
}

export function DashboardOverview({ metrics }: DashboardOverviewProps) {
  const accuracy = metrics?.averageAccuracy ?? null;
  const risk = metrics?.averageHallucinationRisk ?? null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Metric label="Conversations" value={metrics ? String(metrics.conversationCount) : "—"} note="All visible conversations" />
        <Metric label="Average accuracy" value={accuracy === null ? "—" : `${accuracy}%`} note="Across all scored conversations" tone="olive" />
        <Metric label="Average risk" value={risk === null ? "—" : `${risk}%`} note="Across all scored conversations" tone="terracotta" />
        <Metric label="Flagged answers" value={metrics ? String(metrics.flaggedAnswerCount) : "—"} note="Answers that need review" tone="terracotta" />
        <Metric label="Active products" value={metrics ? String(metrics.activeProductCount) : "—"} note="Available to the assistant" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="border border-[#CFC0AE] bg-white p-5 sm:p-6" aria-labelledby="health-heading">
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#A44A2F]">Conversation health</p>
          <h2 id="health-heading" className="mt-1 text-lg font-semibold text-[#2B2722]">Is the assistant behaving?</h2>
          <div className="mt-4 space-y-3 text-xs">
            <HealthRow label="Scored conversations" value={metrics?.scoredConversationCount ?? null} tone="good" />
            <HealthRow label="Average answer accuracy" value={accuracy} suffix="%" tone={accuracy !== null && accuracy < 90 ? "warning" : "good"} />
            <HealthRow label="Answers needing review" value={metrics?.flaggedAnswerCount ?? null} tone={(metrics?.flaggedAnswerCount ?? 0) > 0 ? "warning" : "good"} />
          </div>
        </section>

        <section className="border border-[#CFC0AE] bg-white p-5 sm:p-6" aria-labelledby="owner-actions-heading">
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#A44A2F]">Next actions</p>
          <h2 id="owner-actions-heading" className="mt-1 text-lg font-semibold text-[#2B2722]">What to check first</h2>
          <ol className="mt-4 space-y-3 text-xs leading-5 text-[#6F655B]">
            <li className="border-l-2 border-[#A44A2F] pl-3">Open flagged conversations and review the exact answer and its scores.</li>
            <li className="border-l-2 border-[#CFC0AE] pl-3">Confirm prices, sizes, stock, and product facts in Products.</li>
            <li className="border-l-2 border-[#CFC0AE] pl-3">Use Assistant Settings when the boutique needs to change tone or store information.</li>
          </ol>
        </section>
      </div>

      <details className="border border-[#CFC0AE] bg-[#FAF8F3] p-5 text-xs text-[#6F655B]">
        <summary className="cursor-pointer font-semibold text-[#2B2722]">How the quality scores are calculated</summary>
        <div className="mt-4 grid gap-4 leading-5 md:grid-cols-2">
          <p><strong className="text-[#2B2722]">Accuracy:</strong> 60% catalogue grounding, 25% constraint fit, and 15% response completeness.</p>
          <p><strong className="text-[#2B2722]">Hallucination risk:</strong> unsupported and contradictory claims increase risk. Critical unsupported facts are blocked before display.</p>
        </div>
      </details>
    </div>
  );
}

function Metric({ label, value, note, tone = "ink" }: {
  label: string;
  value: string;
  note: string;
  tone?: "ink" | "olive" | "terracotta";
}) {
  const valueClass = tone === "olive"
    ? "text-[#5D704F]"
    : tone === "terracotta"
      ? "text-[#A44A2F]"
      : "text-[#2B2722]";

  return (
    <div className="border border-[#CFC0AE] bg-white p-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6F655B]">{label}</p>
      <p className={`mt-3 text-3xl font-semibold ${valueClass}`}>{value}</p>
      <p className="mt-1 text-[11px] text-[#8A7B6A]">{note}</p>
    </div>
  );
}

function HealthRow({ label, value, suffix = "", tone }: { label: string; value: number | null; suffix?: string; tone: "good" | "warning" }) {
  return (
    <div className="flex items-center justify-between gap-4 border border-[#E8DFC8] bg-[#FAF7F2] p-3">
      <span className="font-medium text-[#2B2722]">{label}</span>
      <span className={`font-bold ${tone === "warning" ? "text-[#A44A2F]" : "text-[#5D704F]"}`}>
        {value === null ? "—" : `${value}${suffix}`}
      </span>
    </div>
  );
}
