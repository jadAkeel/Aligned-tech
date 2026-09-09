"use client";

import { useEffect } from "react";
import Image from "next/image";
import type { Product } from "@/lib/domain/product";
import { USE_GROUP_CONFIG } from "./catalog-data";

interface ProductComparisonModalProps {
  products: Product[];
  isOpen: boolean;
  onClose: () => void;
  onRemoveProduct: (productId: string) => void;
  onAskConciergeComparison: (products: Product[]) => void;
}

export function ProductComparisonModal({
  products,
  isOpen,
  onClose,
  onRemoveProduct,
  onAskConciergeComparison,
}: ProductComparisonModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  if (!isOpen || products.length === 0) return null;

  const comparisonRows = [
    {
      label: "Category & Use",
      render: (p: Product) => (
        <span className="font-semibold text-[#667052]">
          {USE_GROUP_CONFIG[p.useGroup]?.label || p.useGroup}
        </span>
      ),
    },
    {
      label: "Price (USD)",
      render: (p: Product) => (
        <span className="font-mono font-bold text-base text-[#2B2722]">
          ${p.priceAmount} USD
        </span>
      ),
    },
    {
      label: "Cushioning Profile",
      render: (p: Product) => (
        <span
          className={`capitalize font-medium ${
            p.cushioningLevel === "high"
              ? "text-[#5D704F]"
              : p.cushioningLevel === "medium"
              ? "text-[#667052]"
              : "text-[#6F655B]"
          }`}
        >
          {p.cushioningLevel} Stack
        </span>
      ),
    },
    {
      label: "Chassis Weight",
      render: (p: Product) => (
        <span className="font-mono text-xs text-[#2B2722]">
          {p.weightGrams ? `${p.weightGrams} grams` : "Balanced"}
        </span>
      ),
    },
    {
      label: "Support Level",
      render: (p: Product) => (
        <span className="capitalize text-xs text-[#2B2722]">
          {p.supportLevel} Support
        </span>
      ),
    },
    {
      label: "Flexibility Profile",
      render: (p: Product) => (
        <span className="capitalize text-xs text-[#2B2722]">
          {p.flexibilityLevel} Flex
        </span>
      ),
    },
    {
      label: "Outsole Grip",
      render: (p: Product) => (
        <span className="capitalize text-xs text-[#2B2722]">
          {p.gripLevel} Grip
        </span>
      ),
    },
    {
      label: "Upper Material",
      render: (p: Product) => (
        <span className="text-xs text-[#6F655B]">{p.upperMaterial}</span>
      ),
    },
    {
      label: "Weather Profile",
      render: (p: Product) => (
        <span className="text-xs font-medium text-[#2B2722]">
          {p.waterResistant
            ? "💧 Water-Resistant"
            : p.breathable
            ? "🌬 High Breathability"
            : "Standard Everyday"}
        </span>
      ),
    },
    {
      label: "Stocked EU Sizes",
      render: (p: Product) => (
        <div className="flex flex-wrap gap-1">
          {p.availableSizes.map((sz) => (
            <span
              key={sz}
              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#FAF8F3] text-[#6F655B] border border-[#CFC0AE]"
            >
              {sz}
            </span>
          ))}
        </div>
      ),
    },
    {
      label: "Engineered For",
      render: (p: Product) => (
        <p className="text-xs text-[#6F655B] leading-relaxed">
          {p.bestFor.slice(0, 2).join(" • ")}
        </p>
      ),
    },
    {
      label: "Key Tradeoffs",
      render: (p: Product) => (
        <p className="text-xs text-amber-200/90 leading-relaxed">
          {p.notRecommendedFor[0] || "None noted for intended category"}
        </p>
      ),
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="comparison-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm animate-fade-in"
    >
      <div
        className="relative w-full max-w-5xl max-h-[90vh] bg-[#FFFFFF] rounded-md border border-[#CFC0AE] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >

        <div className="p-4 sm:p-6 border-b border-[#CFC0AE] bg-[#FAF8F3] flex items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 mb-1">
              <span className="w-2 h-2 rounded-full bg-[#A44A2F]" aria-hidden="true" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#667052]">
                Side-by-Side Analysis
              </span>
            </div>
            <h2
              id="comparison-title"
              className="text-lg sm:text-2xl font-extrabold text-[#2B2722] tracking-tight"
            >
              Compare Sneaker Silhouettes ({products.length} of 3)
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {products.length >= 2 && (
              <button
                type="button"
                onClick={() => onAskConciergeComparison(products)}
                className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#A44A2F] hover:bg-[#853722] text-white text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
              >
                <span>💬 Ask Concierge to Compare in Arabizi</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close comparison modal"
              className="p-2 rounded-lg bg-[#FAF8F3] text-[#6F655B] hover:text-[#2B2722] border border-[#CFC0AE] transition-colors focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
            >
              ✕
            </button>
          </div>
        </div>


        <div className="flex-1 overflow-auto p-4 sm:p-6">
          <div className="min-w-[640px]">

            <div className="grid grid-cols-4 gap-4 pb-6 border-b border-[#CFC0AE]">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#6F655B] flex flex-col justify-end">
                <span>Model Specs &amp; Properties</span>
              </div>

              {products.map((product) => {
                const primaryImage =
                  product.images.find((img) => img.isPrimary) || product.images[0];
                return (
                  <div
                    key={product.id}
                    className="bg-[#FAF8F3] rounded-md p-3 border border-[#CFC0AE] flex flex-col justify-between"
                  >
                    <div className="relative aspect-[4/3] rounded-lg overflow-hidden mb-3 bg-[#FFFFFF]">
                      {primaryImage ? (
                        <Image
                          src={primaryImage.publicUrl}
                          alt={primaryImage.altText}
                          fill
                          sizes="200px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-[#8A7B6A]">
                          No photo
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoveProduct(product.id)}
                        aria-label={`Remove ${product.name} from comparison`}
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-[#FAF8F3]/80 text-[#6F655B] hover:text-white border border-[#CFC0AE] flex items-center justify-center text-xs"
                      >
                        ✕
                      </button>
                    </div>

                    <div>
                      <span className="text-[10px] font-mono text-[#667052] block">
                        {product.sku}
                      </span>
                      <h3 className="font-bold text-sm text-[#2B2722] mb-1">
                        {product.name}
                      </h3>
                      <span className="font-mono font-bold text-sm text-[#2B2722]">
                        ${product.priceAmount}
                      </span>
                    </div>
                  </div>
                );
              })}

              {Array.from({ length: 3 - products.length }).map((_, idx) => (
                <div
                  key={`empty-${idx}`}
                  className="rounded-md border border-dashed border-[#CFC0AE] p-6 flex flex-col items-center justify-center text-center text-[#8A7B6A]"
                >
                  <span className="text-xl mb-1">+</span>
                  <span className="text-xs">Add another shoe from catalogue to compare</span>
                </div>
              ))}
            </div>


            <div className="divide-y divide-[#CFC0AE]/60">
              {comparisonRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-4 gap-4 py-3 text-xs items-center">
                  <div className="font-semibold text-[#6F655B] pr-2">
                    {row.label}
                  </div>

                  {products.map((product) => (
                    <div key={product.id} className="pr-2">
                      {row.render(product)}
                    </div>
                  ))}

                  {Array.from({ length: 3 - products.length }).map((_, emptyIdx) => (
                    <div key={`empty-row-${emptyIdx}`} className="text-[#8A7B6A] text-center">
                      —
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>


        <div className="p-4 border-t border-[#CFC0AE] bg-[#FAF8F3] flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-[#6F655B]">
            All comparison facts reflect current active catalogue specs. Zero speculative specs.
          </p>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {products.length >= 2 && (
              <button
                type="button"
                onClick={() => onAskConciergeComparison(products)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-md bg-[#A44A2F] hover:bg-[#853722] text-white text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
              >
                💬 Ask Concierge to Compare ({products.map((p) => p.name).join(" vs ")})
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2.5 rounded-md bg-[#FFFFFF] hover:bg-[#E4D7C7] text-[#2B2722] text-xs font-semibold border border-[#CFC0AE] transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
