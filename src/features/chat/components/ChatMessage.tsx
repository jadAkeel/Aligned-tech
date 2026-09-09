"use client";

import type { ChatMessageItem } from "./chat-data";
import type { Product } from "@/lib/domain/product";
import { InlineProductCard } from "./InlineProductCard";

interface ChatMessageProps {
  message: ChatMessageItem;
  onInspectProduct: (product: Product) => void;
  onSelectRefinement?: (refinementText: string) => void;
}

export function ChatMessage({
  message,
  onInspectProduct,
  onSelectRefinement,
}: ChatMessageProps) {
  const isCustomer = message.sender === "customer";

  if (isCustomer) {
    return (
      <div className="flex justify-end mb-4">
        <div className="min-w-36 w-fit max-w-[85%] bg-[#E4D7C7] text-[#2B2722] rounded-md rounded-tr-sm p-4 border border-[#A44A2F]/30 shadow-sm">
          <div className="flex items-center justify-between gap-3 text-[11px] text-[#6F655B] mb-1.5">
            <span className="font-semibold text-[#667052]">You</span>
            <span>{message.timestamp}</span>
          </div>
          <p
            className="text-sm font-normal leading-relaxed break-words"
            dir={message.scriptDir || "auto"}
          >
            {message.text}
          </p>
        </div>
      </div>
    );
  }


  return (
    <div className="flex justify-start mb-6">
      <div className="max-w-2xl min-w-0 w-full bg-[#FFFFFF] text-[#2B2722] rounded-md rounded-tl-sm p-4 sm:p-5 border border-[#CFC0AE] ">
        <div className="flex items-center justify-between pb-3 border-b border-[#CFC0AE]/70 mb-3 text-xs">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-[#A44A2F]/20 text-[#A44A2F] flex items-center justify-center font-bold text-xs">
              KG
            </div>
            <div>
              <span className="font-bold text-[#2B2722]">KicksGuide Concierge</span>
              <span className="text-[10px] text-[#6F655B] block">
                Lebanese Boutique Assistant
              </span>
            </div>
          </div>

        </div>

        <p
          className="text-sm text-[#2B2722] leading-relaxed mb-4 font-normal break-words"
          dir={message.scriptDir || "auto"}
        >
          {message.text}
        </p>

        {message.recommendedProducts && message.recommendedProducts.length > 0 && (
          <div className="my-4">
            <span className="text-[11px] uppercase font-bold tracking-wider text-[#667052] block mb-2">
              Your options ({message.recommendedProducts.length} pair{message.recommendedProducts.length > 1 ? "s" : ""}):
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {message.recommendedProducts.map((prod) => (
                <InlineProductCard
                  key={prod.id}
                  product={prod}
                  onInspect={onInspectProduct}
                />
              ))}
            </div>
          </div>
        )}

        {message.whyThisFits && (
          <div className="bg-[#FAF8F3] p-3 rounded-lg border-l-2 border-[#A44A2F] mb-3 text-xs">
            <strong className="text-[#2B2722] block text-[11px] uppercase tracking-wider mb-1">
              Why this fits your request:
            </strong>
            <p className="text-[#6F655B] leading-relaxed">{message.whyThisFits}</p>
          </div>
        )}

        {message.tradeoffs && message.tradeoffs.length > 0 && (
          <div className="bg-[#FAF8F3] p-3 rounded-lg border border-[#CFC0AE] mb-3 text-xs">
            <strong className="text-[#6F655B] block text-[11px] uppercase tracking-wider mb-1">
              Trade-offs to consider:
            </strong>
            <ul className="space-y-1 text-[#6F655B] list-disc list-inside">
              {message.tradeoffs.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {message.refinements && message.refinements.length > 0 && onSelectRefinement && (
          <div className="mt-4 pt-3 border-t border-[#CFC0AE]/60">
            <span className="text-[10px] uppercase font-bold tracking-wider text-[#8A7B6A] block mb-2">
              Fine n3addel:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {message.refinements.map((refinement, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSelectRefinement(refinement)}
                  className="min-touch-target px-3 py-1 rounded-sm bg-[#FAF8F3] hover:bg-[#E4D7C7] text-[#667052] hover:text-[#2B2722] border border-[#CFC0AE] text-xs transition-colors focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
                >
                  {refinement}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
