"use client";

import { useState } from "react";
import type { DashboardConversation } from "../dashboard-data";
import { ScoreBadge } from "@/features/chat/components/ScoreBadge";
import { InlineProductCard } from "@/features/chat/components/InlineProductCard";

export interface PaginationMetadata {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface ConversationInspectorProps {
  conversations: DashboardConversation[];
  pagination?: PaginationMetadata;
  isOwner?: boolean;
  loadingConversationId?: string | null;
  onConversationSelect?: (conversationId: string) => void;
  onPageChange?: (newPage: number) => void;
  onRequestOwnerLogin?: () => void;
}

export function ConversationInspector({
  conversations,
  pagination,
  isOwner = false,
  loadingConversationId = null,
  onConversationSelect,
  onPageChange,
  onRequestOwnerLogin,
}: ConversationInspectorProps) {
  const [selectedId, setSelectedId] = useState<string>("");
  const [filter, setFilter] = useState<"all" | "completed" | "flagged">("all");

  const filteredConversations = conversations.filter((c) => {
    if (filter === "all") return true;
    return c.status === filter;
  });

  const selectedConversation = conversations.find((c) => c.id === selectedId);

  return (
    <div className="space-y-4">
      {!isOwner ? (
        <div className="p-3.5 rounded-md bg-[#FFFFFF] border border-[#CFC0AE] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-[#5D704F]" />
            <span className="text-[#6F655B]">
              <strong className="text-[#2B2722]">Public Reviewer — Read Only:</strong> Only sessions explicitly shared by customers are displayed, with personal identifying information (PII) automatically redacted. Private customer transcripts require Boutique Owner credentials.
            </span>
          </div>
          {onRequestOwnerLogin && (
            <button
              type="button"
              onClick={onRequestOwnerLogin}
              className="px-3 py-1.5 rounded-md bg-[#A44A2F] hover:bg-[#853722] text-white font-semibold whitespace-nowrap transition-colors self-start sm:self-auto"
            >
              Sign In as Owner
            </button>
          )}
        </div>
      ) : (
        <div className="p-3.5 rounded-md bg-[#FAF8F3] border border-[#CFC0AE] flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-[#5D704F]" />
            <span className="text-[#6F655B]">
              <strong className="text-[#2B2722]">👑 Boutique Owner Mode:</strong> Displaying all persisted customer transcripts with full unredacted conversation history and operational telemetry.
            </span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4 bg-[#FFFFFF] rounded-md border border-[#CFC0AE] overflow-hidden">
        <div className="p-4 border-b border-[#CFC0AE] bg-[#FAF8F3] flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-[#2B2722]">
            Session Transcripts ({filteredConversations.length})
          </span>

          <div className="flex gap-1 text-[10px]">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`px-2 py-0.5 rounded ${
                filter === "all"
                  ? "bg-[#A44A2F] text-white"
                  : "bg-[#FFFFFF] text-[#6F655B] hover:text-[#2B2722]"
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setFilter("completed")}
              className={`px-2 py-0.5 rounded ${
                filter === "completed"
                  ? "bg-[#A44A2F] text-white"
                  : "bg-[#FFFFFF] text-[#6F655B] hover:text-[#2B2722]"
              }`}
            >
              Completed
            </button>
            <button
              type="button"
              onClick={() => setFilter("flagged")}
              className={`px-2 py-0.5 rounded ${
                filter === "flagged"
                  ? "bg-[#E5484D] text-white"
                  : "bg-[#FFFFFF] text-[#6F655B] hover:text-[#2B2722]"
              }`}
            >
              Flagged
            </button>
          </div>
        </div>

        <div className="divide-y divide-[#CFC0AE] max-h-[680px] overflow-y-auto">
          {filteredConversations.length === 0 && (
            <div className="p-5 text-xs leading-relaxed text-[#6F655B]">
              {isOwner
                ? "No persisted conversations match this filter yet."
                : "No conversations have been shared for review yet. Start a concierge chat and enable sharing before sending a message to make that conversation visible here."}
            </div>
          )}
          {filteredConversations.map((conv) => {
            const isSelected = conv.id === selectedConversation?.id;
            const statusLabel = conv.status === "flagged"
              ? "Safety Flag"
              : conv.status === "completed"
                ? "Completed"
                : conv.status === "archived"
                  ? "Archived"
                  : "Active";
            return (
              <button
                key={conv.id}
                type="button"
                data-conversation-id={conv.id}
                onClick={() => {
                  setSelectedId(conv.id);
                  onConversationSelect?.(conv.id);
                }}
                className={`w-full p-4 text-left transition-colors flex flex-col gap-2 ${
                  isSelected
                    ? "bg-[#A44A2F]/10 border-l-4 border-l-[#A44A2F]"
                    : "hover:bg-[#EFE5D8]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono text-[#8A7B6A]">
                    {conv.createdAt}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                      conv.status === "flagged"
                        ? "bg-[#E5484D]/15 text-[#E5484D] border border-[#E5484D]/30"
                        : "bg-[#5D704F]/15 text-[#5D704F] border border-[#5D704F]/30"
                    }`}
                  >
                    {statusLabel}
                  </span>
                </div>

                <div className="font-semibold text-xs text-[#2B2722] line-clamp-1">
                  {conv.title}
                </div>

                <div className="flex items-center gap-3 text-[11px] text-[#6F655B]">
                  <span>Acc: <strong className="text-[#5D704F]">{conv.averageAccuracy}%</strong></span>
                  <span>Risk: <strong className="text-[#667052]">{conv.averageHallucinationRisk}%</strong></span>
                  <span>{conv.messageCount} msgs</span>
                </div>
              </button>
            );
          })}
        </div>


        {pagination && pagination.totalPages > 1 && (
          <div className="p-3 border-t border-[#CFC0AE] bg-[#FAF8F3] flex items-center justify-between text-xs text-[#6F655B]">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => onPageChange?.(pagination.page - 1)}
                className="px-2.5 py-1 rounded bg-[#FFFFFF] border border-[#CFC0AE] text-[#2B2722] text-[11px] disabled:opacity-40 hover:enabled:bg-[#A44A2F]/20 transition-colors"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => onPageChange?.(pagination.page + 1)}
                className="px-2.5 py-1 rounded bg-[#FFFFFF] border border-[#CFC0AE] text-[#2B2722] text-[11px] disabled:opacity-40 hover:enabled:bg-[#A44A2F]/20 transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>


      <div className="lg:col-span-8 bg-[#FFFFFF] rounded-md border border-[#CFC0AE] overflow-hidden flex flex-col">

        {selectedConversation && (
          <div className="p-5 border-b border-[#CFC0AE] bg-[#FAF8F3]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[11px] font-mono text-[#A44A2F]">
                    Session: {selectedConversation.sessionId}
                  </span>
                  <span className="text-xs text-[#8A7B6A]">•</span>
                  <span className="text-[11px] text-[#6F655B]">
                    Dialect: {selectedConversation.customerLanguage}
                  </span>
                </div>
                <h3 className="text-base font-bold text-[#2B2722]">
                  {selectedConversation.title}
                </h3>
              </div>

              <div className="flex items-center gap-3">
                <div className="text-right">
                  <span className="text-[10px] text-[#6F655B] block uppercase tracking-wider">
                    Session Score
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#5D704F]">
                      {selectedConversation.averageAccuracy}% Acc
                    </span>
                    <span className="text-xs font-bold text-[#667052]">
                      {selectedConversation.averageHallucinationRisk}% Risk
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}


        <div className="p-6 space-y-6 max-h-[640px] overflow-y-auto">
          {!selectedConversation && (
            <div className="min-h-48 flex items-center justify-center text-center text-xs leading-relaxed text-[#6F655B]">
              Select a conversation to load its transcript and answer scores.
            </div>
          )}
          {selectedConversation && loadingConversationId === selectedConversation.id && (
            <div role="status" className="min-h-48 flex items-center justify-center text-center text-xs leading-relaxed text-[#6F655B]">
              Loading this conversation…
            </div>
          )}
          {selectedConversation && loadingConversationId !== selectedConversation.id && selectedConversation.messages.length === 0 && (
            <div className="min-h-48 flex items-center justify-center text-center text-xs leading-relaxed text-[#6F655B]">
              This conversation has no transcript messages.
            </div>
          )}
          {loadingConversationId !== selectedConversation?.id && selectedConversation?.messages.map((msg) => {
            const isUser = msg.sender === "customer";
            return (
              <div
                key={msg.id}
                className={`flex flex-col gap-2 ${
                  isUser ? "items-end" : "items-start"
                }`}
              >

                <div className="flex items-center gap-2 text-[11px] text-[#8A7B6A]">
                  <span className="font-semibold text-[#6F655B]">
                    {isUser ? "Customer Query" : "Concierge Reply"}
                  </span>
                  <span>•</span>
                  <span>{msg.timestamp}</span>
                </div>


                <div
                  className={`p-4 rounded-md text-xs sm:text-sm max-w-2xl leading-relaxed border ${
                    isUser
                      ? "bg-[#A44A2F]/15 border-[#A44A2F]/30 text-[#2B2722]"
                      : "bg-[#FAF8F3] border-[#CFC0AE] text-[#2B2722]"
                  }`}
                  dir={msg.scriptDir || "ltr"}
                >
                  <p>{msg.text}</p>


                  {msg.recommendedProducts && msg.recommendedProducts.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-[#CFC0AE] space-y-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#667052] block">
                        Grounded Catalogue Recommendations:
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {msg.recommendedProducts.map((p) => (
                          <InlineProductCard
                            key={p.id}
                            product={p}
                            onInspect={() => {}}
                          />
                        ))}
                      </div>
                    </div>
                  )}


                  {msg.whyThisFits && (
                    <div className="mt-3 p-2.5 rounded-lg bg-[#FFFFFF] border border-[#CFC0AE] text-xs text-[#6F655B]">
                      <strong className="text-[#2B2722] block mb-0.5">
                        Concierge Rationale:
                      </strong>
                      {msg.whyThisFits}
                    </div>
                  )}


                  {msg.tradeoffs && msg.tradeoffs.length > 0 && (
                    <div className="mt-2 text-[11px] text-[#6F655B]">
                      <span className="font-semibold text-[#2B2722]">Noted Tradeoffs:</span>{" "}
                      {msg.tradeoffs.join("; ")}
                    </div>
                  )}


                  {msg.evaluation && (
                    <div className="mt-4 pt-3 border-t border-[#CFC0AE]">
                      <div className="flex items-center justify-between mb-2">
                        <ScoreBadge evaluation={msg.evaluation} />
                        {isOwner && (
                          <span className="text-[10px] font-mono text-[#8A7B6A]">
                            Prompt: {msg.evaluation.promptVersion}
                          </span>
                        )}
                      </div>


                      {msg.verifiedClaims && msg.verifiedClaims.length > 0 && (
                        <details className="mt-2">
                          <summary className="cursor-pointer text-[10px] font-bold uppercase tracking-wider text-[#6F655B]">
                            Evaluation details ({msg.verifiedClaims.length} claims)
                          </summary>
                          <div className="mt-2 space-y-1">
                          {msg.verifiedClaims.map((claim, idx) => (
                            <div
                              key={idx}
                              className="flex items-center justify-between text-[11px] p-1.5 rounded bg-[#FFFFFF] border border-[#CFC0AE]"
                            >
                              <span className="text-[#2B2722] truncate max-w-[280px]">
                                {claim.claimText}
                              </span>
                              <span
                                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded uppercase ${
                                  claim.verdict === "supported"
                                    ? "text-[#5D704F] bg-[#5D704F]/10"
                                    : claim.verdict === "contradicted"
                                    ? "text-[#E5484D] bg-[#E5484D]/10"
                                    : "text-[#6F655B] bg-[#8A7B6A]/10"
                                }`}
                              >
                                {claim.verdict}
                              </span>
                            </div>
                          ))}
                          </div>
                        </details>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  </div>
);
}
