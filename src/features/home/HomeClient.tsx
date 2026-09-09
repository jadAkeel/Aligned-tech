"use client";

import { useEffect, useState } from "react";
import type { Product } from "@/lib/domain/product";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { CatalogPreview } from "@/features/catalog/components/CatalogPreview";
import { RecommendationAssistant } from "@/features/chat/components/RecommendationAssistant";
import { Footer } from "@/components/Footer";
import { ProductDetailModal } from "@/features/catalog/components/ProductDetailModal";
export interface HomeClientProps {
  initialProducts: Product[];
  isDegraded?: boolean;
  errorMessage?: string;
}

export function HomeClient({
  initialProducts,
  isDegraded = false,
  errorMessage,
}: HomeClientProps) {
  const featuredProduct =
    initialProducts.find((product) => product.slug === "city-glide") ?? initialProducts[0];
  const [assistantExternalQuery, setAssistantExternalQuery] = useState<string | null>(null);
  const [inspectingProduct, setInspectingProduct] = useState<Product | null>(null);

  useEffect(() => {
    if (window.location.hash) return;
    const previousScrollRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    return () => {
      window.history.scrollRestoration = previousScrollRestoration;
    };
  }, []);

  const handleAskAboutProduct = (product: Product) => {
    setAssistantExternalQuery(
      `Baddi 2es2al 3an el ${product.name} ($${product.priceAmount}), kif el fit taba3o w shu el tradeoffs?`
    );
    const conciergeEl = document.getElementById("concierge");
    conciergeEl?.scrollIntoView({ behavior: "smooth" });
  };

  const handleAskToCompare = (prods: Product[]) => {
    if (prods.length < 2) return;
    const names = prods.map((p) => p.name).join(" w ");
    setAssistantExternalQuery(
      `Shou l-far2 ben ${names}? Kif el cushioning w el tradeoffs beneton?`
    );
    const conciergeEl = document.getElementById("concierge");
    conciergeEl?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F3] text-[#2B2722]">
      <Header />

      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <Hero featuredProduct={featuredProduct} />

        {isDegraded && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
            <div
              role="alert"
              className="p-4 rounded-md bg-[#F7E8D1] border border-[#C98A3D]/50 text-[#684314] text-xs sm:text-sm flex items-start gap-3"
            >
              <span className="text-[#A96A20] font-bold text-base leading-none" aria-hidden="true">
                ⚠
              </span>
              <div>
                <p className="font-semibold text-[#684314]">Catalogue notice</p>
                <p className="text-[#7B5525] mt-0.5">
                  {errorMessage ||
                    "Live product database is temporarily unavailable. Storefront is in degraded mode; speculative inventory is omitted."}
                </p>
              </div>
            </div>
          </div>
        )}

        <CatalogPreview
          products={initialProducts}
          onAskAboutProduct={handleAskAboutProduct}
          onAskToCompare={handleAskToCompare}
          isDegraded={isDegraded}
          errorMessage={errorMessage}
        />

        <RecommendationAssistant
          onInspectProduct={(prod) => setInspectingProduct(prod)}
          externalQuery={assistantExternalQuery}
          onClearExternalQuery={() => setAssistantExternalQuery(null)}
        />

      </main>


      <ProductDetailModal
        product={inspectingProduct}
        onClose={() => setInspectingProduct(null)}
        onAskConcierge={(prod) => handleAskAboutProduct(prod)}
      />

      <Footer />
    </div>
  );
}
