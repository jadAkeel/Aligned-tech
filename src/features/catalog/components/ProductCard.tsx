"use client";

import type { Product } from "@/lib/domain/product";
import { ProductVisual } from "./ProductVisual";
import { USE_GROUP_CONFIG } from "./catalog-data";

interface ProductCardProps {
  product: Product;
  onInspect: (product: Product) => void;
  onAskAbout: (product: Product) => void;
  isComparing?: boolean;
  onToggleCompare?: (product: Product) => void;
}

export function ProductCard({
  product,
  onInspect,
  onAskAbout,
  isComparing = false,
  onToggleCompare,
}: ProductCardProps) {
  const useGroupInfo = USE_GROUP_CONFIG[product.useGroup];

  return (
    <article
      aria-labelledby={`product-heading-${product.id}`}
      className="bg-[#FFFFFF] border border-[#CFC0AE] overflow-hidden flex flex-col justify-between hover:border-[#8A7B6A] transition-colors group focus-within:ring-2 focus-within:ring-[#A44A2F]"
    >
      <div>

        <div>
          <ProductVisual product={product} className="rounded-none" />
        </div>


        <div className="px-5 pt-3 pb-2">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#667052]">
              {useGroupInfo.label}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono text-[#8A7B6A]">{product.sku}</span>
              {onToggleCompare && (
                <button
                  type="button"
                  onClick={() => onToggleCompare(product)}
                  aria-pressed={isComparing}
                  aria-label={`${isComparing ? "Remove" : "Add"} ${product.name} to comparison`}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors border ${
                    isComparing
                      ? "bg-[#A44A2F] text-white border-[#A44A2F]"
                      : "bg-[#FAF8F3] text-[#6F655B] hover:text-[#2B2722] border-[#CFC0AE]"
                  }`}
                >
                  {isComparing ? "✓ Comparing" : "+ Compare"}
                </button>
              )}
            </div>
          </div>

          <div className="flex items-baseline justify-between gap-2 mb-2">
            <h3
              id={`product-heading-${product.id}`}
              className="text-lg font-bold text-[#2B2722] group-hover:text-[#A44A2F] transition-colors"
            >
              {product.name}
            </h3>
            <span className="text-lg font-extrabold text-[#2B2722] font-mono">
              ${product.priceAmount}
            </span>
          </div>

          <p className="text-xs text-[#6F655B] line-clamp-2 leading-relaxed mb-4">
            {product.description}
          </p>

          <div className="mb-3 grid grid-cols-3 border-y border-[#CFC0AE] py-3 text-[10px] text-[#6F655B]">
            <p><span className="block text-[#8A7B6A]">Cushion</span><strong className="capitalize text-[#2B2722]">{product.cushioningLevel}</strong></p>
            <p><span className="block text-[#8A7B6A]">Support</span><strong className="capitalize text-[#2B2722]">{product.supportLevel}</strong></p>
            <p><span className="block text-[#8A7B6A]">EU sizes</span><strong className="text-[#2B2722]">{product.availableSizes[0]}–{product.availableSizes.at(-1)}</strong></p>
          </div>

          <p className="mb-2 border-l-2 border-[#A44A2F] pl-2 text-[11px] leading-relaxed text-[#6F655B]">
            {product.bestFor.slice(0, 2).join(" · ")}
          </p>
        </div>
      </div>

      <div className="px-5 pb-5 pt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onInspect(product)}
          className="min-touch-target flex-1 py-2 px-3 rounded-sm bg-transparent hover:bg-[#E4D7C7] text-[#2B2722] text-xs font-semibold border border-[#8A7B6A] transition-colors focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
        >
          Inspect Specs
        </button>

        <button
          type="button"
          onClick={() => onAskAbout(product)}
          className="min-touch-target flex-1 py-2 px-3 rounded-sm bg-[#A44A2F] hover:bg-[#853722] text-white text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
        >
          Ask Concierge
        </button>
      </div>
    </article>
  );
}
