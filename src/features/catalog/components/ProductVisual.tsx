import Image from "next/image";
import type { Product } from "@/lib/domain/product";
import { SneakerSilhouette } from "./SneakerSilhouette";

interface ProductVisualProps {
  product: Product;
  showAttribution?: boolean;
  eager?: boolean;
  className?: string;
}

export function ProductVisual({
  product,
  showAttribution = false,
  eager = false,
  className = "",
}: ProductVisualProps) {
  const image = product.images.find((item) => item.isPrimary) ?? product.images[0];

  if (!image) {
    return (
      <SneakerSilhouette
        name={product.name}
        ankleProfile={product.ankleProfile}
        primaryColor={product.primaryColor}
        secondaryColors={product.secondaryColors}
        className={className}
      />
    );
  }

  return (
    <figure className={`relative overflow-hidden rounded-md bg-[#FAF8F3] ${className}`}>
      <div className="relative aspect-[4/3]">
        <Image
          src={image.publicUrl}
          alt={image.altText}
          fill
          unoptimized={!eager}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          loading={eager ? "eager" : "lazy"}
          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      </div>
      {showAttribution && (
        <figcaption className="flex items-center justify-between gap-3 border-t border-[#CFC0AE] px-3 py-2 text-[10px] text-[#6F655B]">
          <span>Photo by {image.photographer}</span>
          <a
            href={image.sourcePageUrl}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-[#667052] hover:text-[#A44A2F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A44A2F]"
          >
            Source on {image.sourceLicense === "unsplash" ? "Unsplash" : "Pexels"}
          </a>
        </figcaption>
      )}
    </figure>
  );
}
