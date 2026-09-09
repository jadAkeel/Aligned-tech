"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { ChatMessageItem } from "./chat-data";

interface FinishReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  messages: ChatMessageItem[];
  conversationId: string | null;
  capabilityToken?: string | null;
}

export function FinishReportModal({
  isOpen,
  onClose,
  messages,
  conversationId,
  capabilityToken,
}: FinishReportModalProps) {
  const [copied, setCopied] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPersistenceDisabled, setIsPersistenceDisabled] = useState(false);
  const [reportToken, setReportToken] = useState<string | null>(null);
  const [reportUrl, setReportUrl] = useState<string | null>(null);

  const generateReport = useCallback(async () => {


    await Promise.resolve();

    if (!conversationId) {
      setIsLoading(false);
      setIsPersistenceDisabled(true);
      setError(
        "Send a message first to create your conversation report."
      );
      setReportToken(null);
      setReportUrl(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    setIsPersistenceDisabled(false);
    setReportToken(null);
    setReportUrl(null);

    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId,
          ...(capabilityToken ? { capabilityToken } : {}),
        }),
      });

      const json = await res.json().catch(() => null);

      if (!res.ok || !json?.success || !json.data?.token) {
        if (json?.persistence === "disabled" || res.status === 503) {
          setIsPersistenceDisabled(true);
        }
        throw new Error(json?.error || "Report generation failed");
      }

      setReportToken(json.data.token);
      setReportUrl(`${window.location.origin}/report/${json.data.token}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate report");
      setReportToken(null);
      setReportUrl(null);
    } finally {
      setIsLoading(false);
    }
  }, [conversationId, capabilityToken]);

  useEffect(() => {
    if (!isOpen) return;

    closeRef.current?.focus();
    const startTask = window.setTimeout(() => {
      void generateReport();
    }, 0);

    return () => window.clearTimeout(startTask);
  }, [isOpen, generateReport]);

  if (!isOpen) return null;


  const customerMessages = messages.filter((m) => m.sender === "customer");
  const assistantMessages = messages.filter((m) => m.sender === "assistant");


  const allRecommended = assistantMessages.flatMap((m) => m.recommendedProducts || []);
  const uniqueProductNames = Array.from(new Set(allRecommended.map((p) => p.name)));


  const evaluatedMessages = assistantMessages.filter((m) => m.evaluation);
  const avgAccuracy = evaluatedMessages.length > 0
    ? Math.round(
        evaluatedMessages.reduce((sum, m) => sum + (m.evaluation?.accuracy || 0), 0) /
          evaluatedMessages.length
      )
    : 0;

  const copyToClipboard = () => {
    if (reportUrl) {
      navigator.clipboard?.writeText(reportUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2B2722]/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-dialog-title"
    >
      <div className="bg-[#FFFFFF] rounded-md border border-[#CFC0AE] max-w-xl w-full p-6 sm:p-8 shadow-2xl">

        <div className="flex items-start justify-between pb-4 border-b border-[#CFC0AE] mb-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className={`w-2 h-2 rounded-full ${error ? "bg-[#E5484D]" : "bg-[#5D704F]"}`} />
              <span
                className={`text-xs font-semibold uppercase tracking-wider ${
                  error ? "text-[#E5484D]" : "text-[#5D704F]"
                }`}
              >
                {error ? "Report Generation Notice" : "Conversation summary"}
              </span>
            </div>
            <h2 id="report-dialog-title" className="text-2xl font-extrabold text-[#2B2722]">
              Your conversation report
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="min-touch-target p-2 rounded-lg bg-[#FAF8F3] text-[#6F655B] hover:text-[#2B2722] hover:bg-[#E4D7C7] border border-[#CFC0AE] focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
            aria-label="Close report modal"
          >
            ✕
          </button>
        </div>


        <div className="grid grid-cols-3 gap-3 mb-6">
          <div className="bg-[#FAF8F3] p-3 rounded-lg border border-[#CFC0AE] text-center">
            <span className="block text-[10px] text-[#8A7B6A] uppercase font-semibold">
              Questions Answered
            </span>
            <span className="text-xl font-mono font-bold text-[#2B2722]">
              {customerMessages.length}
            </span>
          </div>
          <div className="bg-[#FAF8F3] p-3 rounded-lg border border-[#CFC0AE] text-center">
            <span className="block text-[10px] text-[#8A7B6A] uppercase font-semibold">
              Average Accuracy
            </span>
            <span className="text-xl font-mono font-bold text-[#5D704F]">
              {avgAccuracy}%
            </span>
          </div>
          <div className="bg-[#FAF8F3] p-3 rounded-lg border border-[#CFC0AE] text-center">
            <span className="block text-[10px] text-[#8A7B6A] uppercase font-semibold">
              Hallucination Risk
            </span>
            <span className="text-xl font-mono font-bold text-[#A44A2F]">
              {evaluatedMessages.length ? Math.round(evaluatedMessages.reduce((sum, message) => sum + (message.evaluation?.hallucinationRisk || 0), 0) / evaluatedMessages.length) : 0}%
            </span>
          </div>
        </div>


        <div className="bg-[#FAF8F3] p-4 rounded-md border border-[#CFC0AE] mb-6 text-xs text-[#6F655B] space-y-2">
          <span className="font-bold text-[#2B2722] block">
            Your recommended pairs:
          </span>
          {uniqueProductNames.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {uniqueProductNames.map((name) => (
                <span
                  key={name}
                  className="px-2.5 py-1 rounded-md bg-[#FFFFFF] text-[#667052] font-semibold border border-[#CFC0AE]"
                >
                  {name}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-[#8A7B6A]">No products were recommended in this conversation.</p>
          )}
          <p className="text-[11px] text-[#8A7B6A] pt-1">
            Anyone with this link can view this conversation.
          </p>
        </div>


        {isLoading && (
          <div className="mb-6 p-4 rounded-md bg-[#FAF8F3] border border-[#A44A2F]/30 flex items-center gap-3">
            <div className="w-4 h-4 border-2 border-[#A44A2F] border-t-transparent rounded-full animate-spin" />
            <span className="text-xs text-[#6F655B]">Preparing your report…</span>
          </div>
        )}


        {error && !isLoading && (
          <div className="mb-6 p-4 rounded-md bg-[#F8E4DE] border border-[#E56A54]/40 text-xs space-y-2">
            <p className="font-semibold text-[#2B2722]">Report Generation Unavailable</p>
            <p className="text-[#D5A69D] leading-relaxed">{error}</p>
            {!isPersistenceDisabled && (
              <button
                type="button"
                onClick={generateReport}
                className="mt-2 px-3 py-1.5 rounded-lg bg-[#FFFFFF] hover:bg-[#E4D7C7] text-[#F2B6AA] border border-[#E56A54]/40 font-semibold text-[11px] transition-colors"
              >
                Retry Report Generation
              </button>
            )}
          </div>
        )}


        {reportUrl && !isLoading && !error && (
          <div className="mb-6">
            <label
              htmlFor="report-token-input"
              className="block text-xs font-semibold text-[#6F655B] uppercase tracking-wider mb-2"
            >
              Your report link:
            </label>
            <div className="flex items-center gap-2">
              <input
                id="report-token-input"
                type="text"
                readOnly
                value={reportUrl}
                className="w-full min-touch-target px-3 py-2 rounded-lg bg-[#FAF8F3] text-[#667052] font-mono text-xs border border-[#CFC0AE] select-all focus:outline-none focus:border-[#A44A2F]"
              />
              <button
                type="button"
                onClick={copyToClipboard}
                className="min-touch-target shrink-0 px-4 py-2 rounded-lg bg-[#A44A2F] hover:bg-[#853722] text-white text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
              >
                {copied ? "Copied!" : "Copy Link"}
              </button>
            </div>
          </div>
        )}


        <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#CFC0AE]">
          {reportToken && !error ? (
            <Link
              href={`/report/${reportToken}`}
              target="_blank"
              className="min-touch-target px-5 py-2.5 rounded-lg bg-[#5D704F] hover:bg-[#119e5e] text-white text-xs font-semibold transition-colors flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
            >
              <span>Open report</span>
              <span>↗</span>
            </Link>
          ) : (
            <span className="text-[11px] text-[#8A7B6A]">
              {error ? "No report link created" : "Waiting for report..."}
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="min-touch-target px-6 py-2.5 rounded-lg bg-[#FAF8F3] hover:bg-[#E4D7C7] text-[#2B2722] text-xs font-semibold border border-[#CFC0AE] transition-colors focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
