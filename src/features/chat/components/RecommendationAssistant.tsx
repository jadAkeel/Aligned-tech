"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Product } from "@/lib/domain/product";
import {
  EXAMPLE_PROMPTS,
  INITIAL_CONVERSATION,
  type ChatMessageItem,
  type ExamplePrompt,
} from "./chat-data";
import { ChatMessage } from "./ChatMessage";
import { FinishReportModal } from "./FinishReportModal";

interface RecommendationAssistantProps {
  onInspectProduct: (product: Product) => void;
  externalQuery?: string | null;
  onClearExternalQuery?: () => void;
}

export function RecommendationAssistant({
  onInspectProduct,
  externalQuery,
  onClearExternalQuery,
}: RecommendationAssistantProps) {
  const [messages, setMessages] = useState<ChatMessageItem[]>(INITIAL_CONVERSATION);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [reportCapabilityToken, setReportCapabilityToken] = useState<string | null>(null);
  const [inputText, setInputText] = useState("");
  const [isValidating, setIsValidating] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [failedQuery, setFailedQuery] = useState<string | null>(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [shareForReview, setShareForReview] = useState(false);
  const [isSessionReady, setIsSessionReady] = useState(false);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const storageKey = "kicksguide-active-chat-v1";
    try {
      const saved = window.sessionStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as {
          messages?: ChatMessageItem[];
          conversationId?: string | null;
          reportCapabilityToken?: string | null;
          shareForReview?: boolean;
        };
        if (Array.isArray(parsed.messages) && parsed.messages.length > 0) {
          queueMicrotask(() => {
            setMessages(parsed.messages!);
            setConversationId(typeof parsed.conversationId === "string" ? parsed.conversationId : null);
            setReportCapabilityToken(typeof parsed.reportCapabilityToken === "string" ? parsed.reportCapabilityToken : null);
            setShareForReview(parsed.shareForReview === true);
            setIsSessionReady(true);
          });
          return;
        }
      }
    } catch {
      window.sessionStorage.removeItem(storageKey);
    }

    fetch("/api/settings")
      .then((response) => response.json())
      .then((payload) => {
        const greeting = payload?.settings?.greeting;
        if (typeof greeting === "string" && greeting.trim()) {
          setMessages([{ ...INITIAL_CONVERSATION[0], text: greeting.trim() }]);
        }
      })
      .catch(() => {})
      .finally(() => setIsSessionReady(true));
  }, []);

  useEffect(() => {
    if (!isSessionReady) return;
    window.sessionStorage.setItem("kicksguide-active-chat-v1", JSON.stringify({
      messages,
      conversationId,
      reportCapabilityToken,
      shareForReview,
    }));
  }, [conversationId, isSessionReady, messages, reportCapabilityToken, shareForReview]);


  useEffect(() => {
    const transcript = transcriptRef.current;
    if (!transcript || messages.length <= 1) return;
    const lastMessage = transcript.querySelector<HTMLElement>("[data-message]:last-of-type");
    if (!lastMessage) return;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth";

    if (window.matchMedia("(max-width: 639px)").matches) {
      lastMessage.scrollIntoView({ block: "nearest", behavior });
      return;
    }

    const top = lastMessage.getBoundingClientRect().top
      - transcript.getBoundingClientRect().top + transcript.scrollTop - 20;
    transcript.scrollTo({
      top,
      behavior,
    });
  }, [messages]);

  const requestRecommendation = useCallback((queryText: string) => {
    setIsValidating(true);
    setRequestError(null);

    fetch("/api/chat", {
      method: "POST",
      signal: AbortSignal.timeout(60_000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: queryText,
        ...(conversationId ? { conversationId } : {}),
        ...(reportCapabilityToken ? { capabilityToken: reportCapabilityToken } : {}),
        shareForReview,
      }),
    })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success || !json.data) {
          throw new Error(json?.error || "The recommendation service is unavailable");
        }

        const returnedConversationId = json.meta?.conversationId || json.data?.conversationId;
        if (returnedConversationId && typeof returnedConversationId === "string") {
          setConversationId(returnedConversationId);
        }
        const returnedCapability = json.meta?.reportCapabilityToken || json.data?.reportCapabilityToken;
        if (returnedCapability && typeof returnedCapability === "string") {
          setReportCapabilityToken(returnedCapability);
        }

        setMessages((prev) => [...prev, json.data]);
        setFailedQuery(null);
      })
      .catch((error: unknown) => {
        setFailedQuery(queryText);
        setRequestError(
          error instanceof Error
            ? error.message
            : "The recommendation service is unavailable"
        );
      })
      .finally(() => {
        setIsValidating(false);
      });
  }, [conversationId, reportCapabilityToken, shareForReview]);

  const handleUserSubmit = useCallback((queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed || isValidating) return;


    const userMsg: ChatMessageItem = {
      id: `msg_cust_${Date.now()}`,
      sender: "customer",
      timestamp: "Just now",
      text: trimmed,
      scriptDir: /[\u0600-\u06FF]/.test(trimmed) ? "rtl" : "ltr",
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText("");
    requestRecommendation(trimmed);
  }, [isValidating, requestRecommendation]);

  const handlePromptSelect = (prompt: ExamplePrompt) => {
    handleUserSubmit(prompt.promptText);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleUserSubmit(externalQuery ?? inputText);
    onClearExternalQuery?.();
  };

  const handleResetConversation = () => {
    setMessages(INITIAL_CONVERSATION);
    setConversationId(null);
    setReportCapabilityToken(null);
    setInputText("");
    setRequestError(null);
    setFailedQuery(null);
    window.sessionStorage.removeItem("kicksguide-active-chat-v1");
  };

  const handleTranscriptWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    const transcript = event.currentTarget;
    const atTop = transcript.scrollTop <= 0;
    const atBottom = transcript.scrollTop + transcript.clientHeight >= transcript.scrollHeight - 1;
    const shouldMovePage = transcript.scrollHeight <= transcript.clientHeight
      || (event.deltaY < 0 && atTop)
      || (event.deltaY > 0 && atBottom);

    if (shouldMovePage) {
      event.preventDefault();
      window.scrollBy({ top: event.deltaY, behavior: "auto" });
    }
  };

  return (
    <section id="concierge" aria-labelledby="concierge-heading" className="bg-[#FAF8F3] py-12 sm:py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        <div className="mb-6">
          <h2 id="concierge-heading" className="text-3xl sm:text-4xl text-[#2B2722]">Find your next pair</h2>
        </div>

        <div className="min-w-0 overflow-hidden border border-[#CFC0AE] bg-white sm:grid sm:h-[calc(100dvh-5rem-3rem)] sm:grid-rows-[auto_minmax(0,1fr)_auto]">
          <div className="min-h-16 border-b border-[#CFC0AE] px-4 py-3 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-sm font-semibold">KicksGuide</span>
            {messages.length > 1 && (
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-xs sm:flex sm:gap-3">
                <button type="button" onClick={handleResetConversation} disabled={isValidating}
                  className="min-touch-target px-2 text-[#6F655B] disabled:opacity-50">New chat</button>
                <button type="button" onClick={() => setIsReportModalOpen(true)}
                  disabled={isValidating || !conversationId}
                  className="min-touch-target whitespace-nowrap px-3 border border-[#CFC0AE] text-[#2B2722] disabled:opacity-50">
                  Finish &amp; view report
                </button>
              </div>
            )}
          </div>

          <div ref={transcriptRef}
            className="h-auto overflow-visible touch-pan-y space-y-4 p-4 outline-none sm:h-auto sm:min-h-0 sm:overflow-y-auto sm:p-4 sm:[scrollbar-gutter:stable]"
            onWheel={handleTranscriptWheel}
            tabIndex={0}
            role="log" aria-live="polite" aria-label="Sneaker Concierge Transcript" aria-busy={isValidating}>
            {messages.map((message) => (
              <div key={message.id} data-message={message.id}>
                <ChatMessage message={message} onInspectProduct={onInspectProduct}
                  onSelectRefinement={(refine) => handleUserSubmit(refine)} />
              </div>
            ))}

            {messages.length === 1 && (
              <section aria-label="Try a question" className="grid gap-2 sm:grid-cols-3">
                {EXAMPLE_PROMPTS.slice(0, 3).map((prompt) => (
                  <button key={prompt.id} type="button" onClick={() => handlePromptSelect(prompt)}
                    className="min-touch-target border border-[#CFC0AE] p-3 text-left text-xs text-[#6F655B] hover:bg-[#FAF8F3]"
                    aria-label={`Ask: ${prompt.promptText}`}>
                    {prompt.category}
                    <span className="block mt-1 text-[#2B2722]">{prompt.promptText}</span>
                  </button>
                ))}
              </section>
            )}

            {isValidating && (
              <section role="status" aria-label="Finding your pair" className="flex items-center gap-3 text-sm text-[#6F655B] py-3">
                <span className="w-4 h-4 border-2 border-[#A44A2F] border-t-transparent rounded-full animate-spin shrink-0" />
                Finding a few options for you…
              </section>
            )}

            {requestError && failedQuery && !isValidating && (
              <section role="alert" className="border border-[#E56A54]/50 bg-[#F8E4DE] p-4 text-sm text-[#7C2F27]">
                <p>{requestError}</p>
                <button type="button" onClick={() => requestRecommendation(failedQuery)}
                  className="min-touch-target mt-2 underline">Try again</button>
              </section>
            )}
          </div>

          <form onSubmit={handleFormSubmit} className="flex items-center gap-2 p-3 sm:p-4 border-t border-[#CFC0AE]">
            <input ref={inputRef} type="text" dir="auto" value={externalQuery ?? inputText}
              onChange={(event) => { onClearExternalQuery?.(); setInputText(event.target.value); }}
              placeholder="What are you looking for?"
              className="min-touch-target min-w-0 flex-1 px-3 py-3 bg-white text-[#2B2722] placeholder-[#6F655B] border border-[#CFC0AE] text-sm"
              disabled={isValidating} maxLength={800} aria-label="Ask the sneaker recommendation assistant" />
            <button type="submit" disabled={!(externalQuery ?? inputText).trim() || isValidating}
              className="min-touch-target shrink-0 px-4 py-3 bg-[#A44A2F] hover:bg-[#853722] disabled:bg-[#E4D7C7] disabled:text-[#6F655B] text-white text-sm">
              Send
            </button>
          </form>
        </div>

        {!conversationId && (
          <details className="mt-3 text-xs text-[#6F655B]">
            <summary className="cursor-pointer min-touch-target flex items-center">Conversation privacy</summary>
            <label className="flex items-start gap-2 pb-3">
              <input type="checkbox" checked={shareForReview} disabled={isValidating}
                onChange={(event) => setShareForReview(event.target.checked)} />
              Share this conversation with the boutique owner for quality review. It will only appear in the private owner dashboard; leave unchecked to keep it out of review.
            </label>
          </details>
        )}

        <FinishReportModal isOpen={isReportModalOpen} onClose={() => setIsReportModalOpen(false)}
          messages={messages} conversationId={conversationId} capabilityToken={reportCapabilityToken} />
      </div>
    </section>
  );
}
