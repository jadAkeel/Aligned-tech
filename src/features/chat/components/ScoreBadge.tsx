"use client";

import { useState } from "react";
import type { MessageEvaluation } from "@/lib/domain/evaluation";

interface ScoreBadgeProps {
  evaluation: MessageEvaluation;
}

export function ScoreBadge({ evaluation }: ScoreBadgeProps) {
  const [showDetails, setShowDetails] = useState(false);

  const { accuracy, hallucinationRisk, components } = evaluation;

  return (
    <div className="mt-3 pt-2.5 border-t border-[#CFC0AE]/70 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#FAF8F3] border border-[#A44A2F]/30">
            <span className="text-[10px] uppercase font-bold text-[#6F655B]">Accuracy:</span>
            <span className="font-mono font-extrabold text-[#2B2722]">{accuracy}%</span>
            <span className="text-[10px] text-[#6F655B]">{evaluation.blocked ? "Flagged; safe reply shown" : evaluation.shouldRegenerate ? "Review required" : "Checked"}</span>
          </div>

          <div className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#FAF8F3] border border-[#5D704F]/30">
            <span className="text-[10px] uppercase font-bold text-[#6F655B]">Risk:</span>
            <span className="font-mono font-extrabold text-[#5D704F]">{hallucinationRisk}%</span>
            <span className="text-[10px] text-[#6F655B]">({hallucinationRisk >= 40 ? "High" : hallucinationRisk > 15 ? "Moderate" : "Low"})</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowDetails(!showDetails)}
          className="text-[11px] text-[#667052] hover:text-[#A44A2F] underline focus-visible:ring-2 focus-visible:ring-[#A44A2F] rounded px-1"
          aria-expanded={showDetails}
        >
          {showDetails ? "Hide Score Breakdown" : "Inspect Scoring Evidence"}
        </button>
      </div>

      {showDetails && (
        <div className="mt-3 p-3 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[11px] space-y-2 text-[#6F655B]">
          <div className="flex items-center justify-between border-b border-[#CFC0AE]/60 pb-1.5 font-medium text-[#2B2722]">
            <span>Deterministic Scoring Formula</span>
            <span className="font-mono text-[#667052]">{evaluation.blocked ? "Rejected draft audit" : "Answer audit"}</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center py-1">
            <div className="bg-[#FFFFFF] p-1.5 rounded border border-[#CFC0AE]">
              <span className="block text-[9px] uppercase text-[#8A7B6A]">Grounding (60%)</span>
              <span className="font-mono font-bold text-[#2B2722]">
                {Math.round(components.grounding * 100)}%
              </span>
            </div>
            <div className="bg-[#FFFFFF] p-1.5 rounded border border-[#CFC0AE]">
              <span className="block text-[9px] uppercase text-[#8A7B6A]">Constraint Fit (25%)</span>
              <span className="font-mono font-bold text-[#2B2722]">
                {Math.round(components.constraintFit * 100)}%
              </span>
            </div>
            <div className="bg-[#FFFFFF] p-1.5 rounded border border-[#CFC0AE]">
              <span className="block text-[9px] uppercase text-[#8A7B6A]">Completeness (15%)</span>
              <span className="font-mono font-bold text-[#2B2722]">
                {Math.round(components.completeness * 100)}%
              </span>
            </div>
          </div>
          <p className="text-[10px] text-[#8A7B6A] leading-relaxed">
            Formula: round(100 * (0.60 * grounding + 0.25 * constraint_fit + 0.15 * completeness)). Evaluated via
            strict database schema comparisons.
          </p>
        </div>
      )}
    </div>
  );
}
