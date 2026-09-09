"use client";

import { useEffect, useRef } from "react";
import type { Product } from "@/lib/domain/product";
import { ProductVisual } from "./ProductVisual";
import { USE_GROUP_CONFIG } from "./catalog-data";

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAskConcierge: (product: Product) => void;
}

export function ProductDetailModal({
  product,
  onClose,
  onAskConcierge,
}: ProductDetailModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (product) {
      closeButtonRef.current?.focus();
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          onClose();
        }
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }
  }, [product, onClose]);

  if (!product) return null;

  const useGroupInfo = USE_GROUP_CONFIG[product.useGroup];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2B2722]/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="bg-[#FFFFFF] rounded-md border border-[#CFC0AE] max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl p-6 sm:p-8">
        <div className="flex items-start justify-between pb-4 border-b border-[#CFC0AE] mb-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold uppercase tracking-wider text-[#667052]">
                {useGroupInfo.label}
              </span>
              <span className="text-[#8A7B6A]">•</span>
              <span className="text-xs font-mono text-[#6F655B]">{product.sku}</span>
            </div>
            <h2 id="modal-title" className="text-2xl sm:text-3xl font-extrabold text-[#2B2722]">
              {product.name}
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="min-touch-target p-2 rounded-lg bg-[#FAF8F3] text-[#6F655B] hover:text-[#2B2722] hover:bg-[#E4D7C7] border border-[#CFC0AE] focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
            aria-label="Close product details dialog"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div>
            <ProductVisual product={product} showAttribution className="mb-3" />
          </div>

          <div className="space-y-4">
            <div>
              <span className="text-[10px] uppercase font-bold text-[#5D704F] tracking-wider block mb-1">
                Verified Commercial Facts
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-[#2B2722] font-mono">
                  ${product.priceAmount}
                </span>
                <span className="text-xs text-[#6F655B]">USD • Inclusive of Beirut delivery</span>
              </div>
            </div>

            <div className="bg-[#FAF8F3] p-4 rounded-md border border-[#CFC0AE] space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#6F655B]">Gender Fit:</span>
                <span className="font-semibold text-[#2B2722] capitalize">{product.genderFit}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6F655B]">Weight:</span>
                <span className="font-semibold text-[#2B2722]">{product.weightGrams} grams</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6F655B]">Upper Material:</span>
                <span className="font-semibold text-[#2B2722]">{product.upperMaterial}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6F655B]">Outsole Material:</span>
                <span className="font-semibold text-[#2B2722]">{product.outsoleMaterial}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6F655B]">Closure &amp; Profile:</span>
                <span className="font-semibold text-[#2B2722]">
                  {product.closureType} • {product.ankleProfile} ankle
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6F655B]">Toe Shape:</span>
                <span className="font-semibold text-[#2B2722] capitalize">{product.toeShape}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6F655B]">Weather Rating:</span>
                <span className="font-semibold text-[#2B2722]">
                  {product.waterResistant ? "Water-Resistant" : product.breathable ? "High Breathability" : "Dry Weather"}
                </span>
              </div>
            </div>

            <div>
              <span className="text-xs font-semibold text-[#6F655B] block mb-1">
                Stocked Sizes (EU):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {product.availableSizes.map((size) => (
                  <span
                    key={size}
                    className="px-2 py-1 rounded bg-[#FAF8F3] font-mono font-bold text-xs text-[#A44A2F] border border-[#CFC0AE]"
                  >
                    EU {size}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <div className="bg-[#FAF8F3] p-4 rounded-md border border-[#5D704F]/30">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5D704F] block mb-2">
              ✓ Grounded Best For
            </span>
            <ul className="text-xs text-[#6F655B] space-y-1.5 list-disc list-inside">
              {product.bestFor.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="bg-[#FAF8F3] p-4 rounded-md border border-[#F59E0B]/30">
            <span className="text-xs font-bold uppercase tracking-wider text-[#F59E0B] block mb-2">
              ⚠️ Trade-offs / Not Recommended For
            </span>
            <ul className="text-xs text-[#6F655B] space-y-1.5 list-disc list-inside">
              {product.notRecommendedFor.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#CFC0AE]">
          <button
            type="button"
            onClick={onClose}
            className="min-touch-target px-5 py-2.5 rounded-lg bg-[#FAF8F3] text-[#6F655B] hover:text-[#2B2722] hover:bg-[#E4D7C7] text-xs font-semibold border border-[#CFC0AE] transition-colors focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
          >
            Back to collection
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onAskConcierge(product);
            }}
            className="min-touch-target px-6 py-2.5 rounded-lg bg-[#A44A2F] hover:bg-[#853722] text-white text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
          >
            Ask Concierge About {product.name}
          </button>
        </div>
      </div>
    </div>
  );
}
