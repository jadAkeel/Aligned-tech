import type { Product } from "@/lib/domain/product";
import { ProductVisual } from "@/features/catalog/components/ProductVisual";

interface HeroProps {
  featuredProduct?: Product;
}

export function Hero({ featuredProduct }: HeroProps) {
  return (
    <section
      aria-labelledby="hero-title"
      className="bg-[#FAF8F3] border-b border-[#CFC0AE]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-20">
        <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div className="max-w-xl">
            <div className="mb-7 border-l-2 border-[#A44A2F] pl-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#667052]">
                Beirut sneaker concierge
              </p>
            </div>

            <h1
              id="hero-title"
              className="mb-7 text-5xl leading-[0.98] text-[#2B2722] sm:text-6xl lg:text-7xl"
            >
              Engineered sneaker fit,
              <span className="block italic text-[#A44A2F]">chosen for real life.</span>
            </h1>

            <p className="mb-9 max-w-lg text-base leading-7 text-[#6F655B] sm:text-lg">
              Tell us how you move, what you wear, and what you want to spend.
              We&apos;ll narrow the collection to a few honest, practical choices.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href="#concierge"
                className="min-touch-target inline-flex items-center justify-center rounded-sm bg-[#A44A2F] px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#853722] focus-visible:ring-2 focus-visible:ring-[#A44A2F] focus-visible:ring-offset-2"
              >
                Find my pair
                <svg
                  className="ml-2 h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </a>
              <a
                href="#catalog-preview"
                className="min-touch-target inline-flex items-center justify-center rounded-sm border border-[#8A7B6A] bg-transparent px-7 py-3.5 text-sm font-semibold text-[#2B2722] transition-colors hover:bg-[#FFFFFF] focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
              >
                Browse the collection
              </a>
            </div>

          </div>

          <div>
            {featuredProduct ? (
              <div>
                <ProductVisual
                  product={featuredProduct}
                  showAttribution
                  eager
                  className="rounded-none [&>div]:aspect-[5/4] sm:[&>div]:aspect-[4/3] lg:[&>div]:aspect-[5/4] [&_img]:object-[45%_68%]"
                />
                <div className="border-b border-[#CFC0AE] bg-[#FFFFFF] px-4 py-4">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#667052]">
                      Featured from the collection
                    </p>
                    <p className="mt-1 text-base font-semibold text-[#2B2722]">{featuredProduct.name}</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="aspect-[5/4] bg-[#E4D7C7]" aria-hidden="true" />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
