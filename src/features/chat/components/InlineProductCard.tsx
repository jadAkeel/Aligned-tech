"use client";

import type { Product } from "@/lib/domain/product";
import { ProductVisual } from "@/features/catalog/components/ProductVisual";
import { USE_GROUP_CONFIG } from "@/features/catalog/components/catalog-data";

interface InlineProductCardProps {
  product: Product;
  onInspect: (product: Product) => void;
}

export function InlineProductCard({ product, onInspect }: InlineProductCardProps) {
  const useGroupInfo = USE_GROUP_CONFIG[product.useGroup];

  return (
    <div className="mt-3 bg-[#FAF8F3] rounded-md border border-[#CFC0AE] p-3 sm:p-4 max-w-md">
      <div className="flex flex-col sm:flex-row gap-3 items-center">
        <div className="w-full sm:w-36 shrink-0">
          <ProductVisual product={product} />
        </div>

        <div className="w-full">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#667052]">
              {useGroupInfo.label}
            </span>
            <span className="text-[10px] font-mono text-[#5D704F] flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#5D704F]" /> In Stock
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-2 mb-1.5">
            <h4 className="font-bold text-sm text-[#2B2722]">{product.name}</h4>
            <span className="font-mono font-extrabold text-sm text-[#A44A2F]">
              ${product.priceAmount}
            </span>
          </div>

          <div className="flex flex-wrap gap-1 mb-2 text-[10px]">
            <span className="px-1.5 py-0.5 rounded bg-[#FFFFFF] text-[#6F655B] border border-[#CFC0AE]">
              Cushion: {product.cushioningLevel}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[#FFFFFF] text-[#6F655B] border border-[#CFC0AE]">
              Weight: {product.weightGrams}g
            </span>
            {product.waterResistant && (
              <span className="px-1.5 py-0.5 rounded bg-[#FFFFFF] text-[#667052] border border-[#CFC0AE]">
                Water-Resistant
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 mb-3 text-[10px]">
            <span className="text-[#8A7B6A]">Sizes:</span>
            <span className="font-mono text-[#6F655B]">
              EU {product.availableSizes.slice(0, 4).join(", ")}
              {product.availableSizes.length > 4 && "..."}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onInspect(product)}
            className="min-touch-target w-full py-1.5 px-3 rounded-lg bg-[#FFFFFF] hover:bg-[#E4D7C7] text-[#2B2722] text-xs font-semibold border border-[#CFC0AE] transition-colors focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
          >
            Inspect Verified Specs
          </button>
        </div>
      </div>
    </div>
  );
}
