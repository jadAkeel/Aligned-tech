"use client";

import { useState, useMemo } from "react";
import type { Product, AttributeLevel } from "@/lib/domain/product";
import { ProductCard } from "./ProductCard";
import { ProductDetailModal } from "./ProductDetailModal";
import { ProductComparisonModal } from "./ProductComparisonModal";

interface CatalogPreviewProps {
  products?: Product[];
  onAskAboutProduct: (product: Product) => void;
  onAskToCompare?: (products: Product[]) => void;
  isDegraded?: boolean;
  errorMessage?: string;
}

export function CatalogPreview({
  products = [],
  onAskAboutProduct,
  onAskToCompare,
  isDegraded = false,
  errorMessage,
}: CatalogPreviewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [priceBand, setPriceBand] = useState<"all" | "budget" | "mid" | "premium">("all");
  const [selectedSize, setSelectedSize] = useState<number | "all">("all");
  const [cushioningFilter, setCushioningFilter] = useState<AttributeLevel | "all">("all");
  const [inspectingProduct, setInspectingProduct] = useState<Product | null>(null);
  const [comparisonIds, setComparisonIds] = useState<string[]>([]);
  const [isComparisonModalOpen, setIsComparisonModalOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(9);

  const handleToggleCompare = (product: Product) => {
    setComparisonIds((prev) => {
      if (prev.includes(product.id)) {
        return prev.filter((id) => id !== product.id);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), product.id];
      }
      return [...prev, product.id];
    });
  };

  const handleRemoveFromComparison = (productId: string) => {
    setComparisonIds((prev) => prev.filter((id) => id !== productId));
  };

  const handleClearComparison = () => {
    setComparisonIds([]);
  };

  const comparedProducts = useMemo(() => {
    return products.filter((p) => comparisonIds.includes(p.id));
  }, [products, comparisonIds]);

  const handleAskConciergeComparison = (prods: Product[]) => {
    setIsComparisonModalOpen(false);
    if (onAskToCompare) {
      onAskToCompare(prods);
    } else if (prods.length >= 2) {
      onAskAboutProduct(prods[0]);
    }
  };


  const allSizes = useMemo(() => [36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46], []);


  const filteredProducts = useMemo(() => {
    return products.filter((product) => {

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = product.name.toLowerCase().includes(query);
        const matchesDesc = product.description.toLowerCase().includes(query);
        const matchesUpper = product.upperMaterial.toLowerCase().includes(query);
        const matchesTags = product.visualStyleTags.some((tag) =>
          tag.toLowerCase().includes(query)
        );
        if (!matchesName && !matchesDesc && !matchesUpper && !matchesTags) {
          return false;
        }
      }


      if (priceBand === "budget" && product.priceAmount > 100) return false;
      if (
        priceBand === "mid" &&
        (product.priceAmount < 100 || product.priceAmount > 140)
      )
        return false;
      if (priceBand === "premium" && product.priceAmount <= 140) return false;


      if (
        selectedSize !== "all" &&
        !product.availableSizes.includes(selectedSize)
      ) {
        return false;
      }


      if (
        cushioningFilter !== "all" &&
        product.cushioningLevel !== cushioningFilter
      ) {
        return false;
      }

      return true;
    });
  }, [products, searchQuery, priceBand, selectedSize, cushioningFilter]);

  const visibleProducts = filteredProducts.slice(0, visibleCount);

  const resetFilters = () => {
    setSearchQuery("");
    setPriceBand("all");
    setSelectedSize("all");
    setCushioningFilter("all");
    setVisibleCount(9);
  };

  return (
    <section
      id="catalog-preview"
      aria-labelledby="catalog-heading"
      className="bg-[#FAF8F3] py-16"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
          <div>
            <div className="inline-flex items-center gap-2 border-l-2 border-[#667052] pl-3 mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#667052]">
                The collection
              </span>
            </div>
            <h2
              id="catalog-heading"
              className="text-3xl sm:text-4xl font-extrabold text-[#2B2722] tracking-tight"
            >
              Find your next pair
            </h2>
            <p className="text-sm sm:text-base text-[#6F655B] mt-2">
              Browse {products.length} boutique styles with clear sizing, prices, materials, and comfort profiles.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-[#6F655B]">
              Showing <strong className="text-[#2B2722]">{Math.min(visibleCount, filteredProducts.length)}</strong> of{" "}
              {filteredProducts.length} styles
            </span>
            {(searchQuery ||
              priceBand !== "all" ||
              selectedSize !== "all" ||
              cushioningFilter !== "all") && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs text-[#A44A2F] hover:underline focus-visible:ring-2 focus-visible:ring-[#A44A2F] rounded"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>

        {isDegraded && (
          <div
            role="alert"
            className="mb-8 p-4 rounded-md bg-amber-950/30 border border-amber-500/40 text-amber-200 text-xs sm:text-sm flex items-start gap-3"
          >
            <span className="text-amber-400 font-bold text-base leading-none" aria-hidden="true">
              ⚠
            </span>
            <div>
              <p className="font-semibold text-amber-300">Live Inventory Degraded</p>
              <p className="text-amber-200/90 mt-0.5">
                {errorMessage ||
                  "The active product catalogue could not be verified from Supabase. Grounding integrity requires that unverified or speculative products are not displayed."}
              </p>
            </div>
          </div>
        )}

        <div className="bg-[#FFFFFF] p-4 sm:p-5 rounded-md border border-[#CFC0AE] mb-8 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label
                htmlFor="catalogue-search"
                className="block text-xs font-semibold uppercase tracking-wider text-[#6F655B] mb-1.5"
              >
                Search by Model or Feature
              </label>
              <div className="relative">
                <input
                  id="catalogue-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value); setVisibleCount(9); }}
                  placeholder="e.g. Pace One, mesh, waterproof, flat sole..."
                  className="w-full min-touch-target px-4 py-2.5 rounded-lg bg-[#FAF8F3] text-[#2B2722] placeholder-[#8A7B6A] border border-[#CFC0AE] text-xs focus:border-[#A44A2F] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => { setSearchQuery(""); setVisibleCount(9); }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#6F655B] hover:text-[#2B2722]"
                    aria-label="Clear search query"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="price-band-select"
                className="block text-xs font-semibold uppercase tracking-wider text-[#6F655B] mb-1.5"
              >
                Price Band (USD)
              </label>
              <select
                id="price-band-select"
                value={priceBand}
                onChange={(e) => {
                  setPriceBand(e.target.value as "all" | "budget" | "mid" | "premium");
                  setVisibleCount(9);
                }}
                className="w-full min-touch-target px-3 py-2.5 rounded-lg bg-[#FAF8F3] text-[#2B2722] border border-[#CFC0AE] text-xs focus:border-[#A44A2F] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
              >
                <option value="all">All Prices ($70 - $170)</option>
                <option value="budget">Budget (Under $100)</option>
                <option value="mid">Mid-Range ($100 - $140)</option>
                <option value="premium">Premium ($140+)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="cushioning-select"
                className="block text-xs font-semibold uppercase tracking-wider text-[#6F655B] mb-1.5"
              >
                Cushioning Level
              </label>
              <select
                id="cushioning-select"
                value={cushioningFilter}
                onChange={(e) => {
                  setCushioningFilter(e.target.value as AttributeLevel | "all");
                  setVisibleCount(9);
                }}
                className="w-full min-touch-target px-3 py-2.5 rounded-lg bg-[#FAF8F3] text-[#2B2722] border border-[#CFC0AE] text-xs focus:border-[#A44A2F] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
              >
                <option value="all">All Cushioning Profiles</option>
                <option value="low">Low (Firm / Direct Ground Feel)</option>
                <option value="medium">Medium (Balanced)</option>
                <option value="high">High (Plush Max Cushion)</option>
              </select>
            </div>
          </div>

          <div className="pt-2 border-t border-[#CFC0AE]/60">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-[#6F655B] mr-2">Filter by EU Size:</span>
              <button
                type="button"
                onClick={() => { setSelectedSize("all"); setVisibleCount(9); }}
                className={`min-touch-target px-3 py-1 rounded text-xs font-mono transition-colors border focus-visible:ring-2 focus-visible:ring-[#A44A2F] ${
                  selectedSize === "all"
                    ? "bg-[#A44A2F] text-white border-[#A44A2F]"
                    : "bg-[#FAF8F3] text-[#6F655B] hover:text-[#2B2722] border-[#CFC0AE]"
                }`}
              >
                All Sizes
              </button>
              {allSizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => { setSelectedSize(size); setVisibleCount(9); }}
                  className={`min-touch-target px-2.5 py-1 rounded text-xs font-mono transition-colors border focus-visible:ring-2 focus-visible:ring-[#A44A2F] ${
                    selectedSize === size
                      ? "bg-[#A44A2F] text-white border-[#A44A2F]"
                      : "bg-[#FAF8F3] text-[#6F655B] hover:text-[#2B2722] border-[#CFC0AE]"
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        </div>


        {filteredProducts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onInspect={(prod) => setInspectingProduct(prod)}
                onAskAbout={(prod) => onAskAboutProduct(prod)}
                isComparing={comparisonIds.includes(product.id)}
                onToggleCompare={handleToggleCompare}
              />
            ))}
          </div>
        ) : isDegraded ? (
          <div className="bg-[#FFFFFF] rounded-md border border-amber-500/30 p-12 text-center max-w-lg mx-auto">
            <span className="w-12 h-12 rounded-full bg-[#FAF8F3] text-amber-400 flex items-center justify-center mx-auto mb-4 border border-amber-500/30 text-lg">
              ⚠
            </span>
            <h3 className="text-lg font-bold text-[#2B2722] mb-2">Catalogue Temporarily Unavailable</h3>
            <p className="text-xs text-[#6F655B] leading-relaxed mb-6">
              Our live database connection is currently unavailable, so unverified inventory is not shown.
            </p>
          </div>
        ) : (
          <div className="bg-[#FFFFFF] rounded-md border border-[#CFC0AE] p-12 text-center max-w-lg mx-auto">
            <span className="w-12 h-12 rounded-full bg-[#FAF8F3] text-[#6F655B] flex items-center justify-center mx-auto mb-4 border border-[#CFC0AE] text-lg">
              ∅
            </span>
            <h3 className="text-lg font-bold text-[#2B2722] mb-2">No Matching Silhouettes</h3>
            <p className="text-xs text-[#6F655B] leading-relaxed mb-6">
              Our boutique does not carry models matching your current combination of filters. As part of
              our grounding commitment, we never invent speculative shoes.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="min-touch-target px-6 py-2.5 rounded-sm bg-[#A44A2F] hover:bg-[#853722] text-white text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
            >
              Clear All Filters
            </button>
          </div>
        )}

        {visibleCount < filteredProducts.length && (
          <div className="mt-8 text-center">
            <button type="button" onClick={() => setVisibleCount((count) => count + 6)}
              className="min-touch-target border border-[#8A7B6A] bg-white px-6 py-3 text-sm text-[#2B2722] hover:bg-[#E4D7C7]">
              Show more
            </button>
          </div>
        )}


        {comparisonIds.length > 0 && (
          <aside
            aria-label="Sneaker comparison tray"
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-[#FFFFFF]/95 backdrop-blur-md border border-[#A44A2F] shadow-2xl rounded-md p-3 px-4 sm:px-6 flex items-center gap-3 sm:gap-6 animate-fade-in max-w-[95vw]"
          >
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#A44A2F] animate-pulse" />
              <span className="text-xs sm:text-sm font-bold text-[#2B2722] whitespace-nowrap">
                Comparing {comparisonIds.length} of 3
              </span>
            </div>

            <div className="hidden sm:flex items-center gap-2">
              {comparedProducts.map((p) => (
                <span
                  key={p.id}
                  className="px-2 py-1 rounded bg-[#FAF8F3] border border-[#CFC0AE] text-[11px] font-semibold text-[#667052]"
                >
                  {p.name}
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsComparisonModalOpen(true)}
                className="px-4 py-2 rounded-md bg-[#A44A2F] hover:bg-[#853722] text-white text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
              >
                Compare Side-by-Side
              </button>
              <button
                type="button"
                onClick={handleClearComparison}
                aria-label="Clear selected shoes"
                className="p-2 rounded-md bg-[#FAF8F3] hover:bg-[#E4D7C7] text-[#6F655B] hover:text-[#2B2722] border border-[#CFC0AE] text-xs font-semibold transition-colors"
              >
                ✕ Clear
              </button>
            </div>
          </aside>
        )}


        <ProductComparisonModal
          products={comparedProducts}
          isOpen={isComparisonModalOpen}
          onClose={() => setIsComparisonModalOpen(false)}
          onRemoveProduct={handleRemoveFromComparison}
          onAskConciergeComparison={handleAskConciergeComparison}
        />


        <ProductDetailModal
          product={inspectingProduct}
          onClose={() => setInspectingProduct(null)}
          onAskConcierge={(prod) => onAskAboutProduct(prod)}
        />
      </div>
    </section>
  );
}
