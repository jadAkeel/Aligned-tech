"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import type { Product, ProductStatus, StockStatus, UseGroup, AttributeLevel } from "@/lib/domain/product";
import { USE_GROUP_CONFIG } from "@/features/catalog/components/catalog-data";
import type { VisualAnalysisResult } from "@/app/api/catalog/analyze-image/route";
import { getAuthHeaders, subscribeOwnerSession } from "@/lib/auth/client-auth";
import { ProductFactsEditor } from "./ProductFactsEditor";
import { OwnerAuthModal } from "@/components/OwnerAuthModal";

interface ProductCatalogManagerProps {
  products: Product[];
  onUpdateProduct?: (updated: Product) => void;
  isOwner?: boolean;
  onRequestOwnerLogin?: () => void;
}

export function ProductCatalogManager({
  products: initialProducts,
  onUpdateProduct,
  isOwner = false,
  onRequestOwnerLogin,
}: ProductCatalogManagerProps) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGroup, setSelectedGroup] = useState<UseGroup | "all">("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState<number>(0);
  const [notification, setNotification] = useState<string | null>(null);
  const [factsProduct, setFactsProduct] = useState<Product | null>(null);
  const refreshCatalogue = useCallback(async () => {
    const response = await fetch(`/api/catalog/products${isOwner ? "?scope=owner" : ""}`, { headers: getAuthHeaders(), cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not refresh catalogue");
    setProducts(result.products);
  }, [isOwner]);

  useEffect(() => {
    const refresh = () => { void refreshCatalogue().catch(() => setNotification("Catalogue refresh failed. Please reload to retry.")); };
    refresh();
    return subscribeOwnerSession(refresh);
  }, [refreshCatalogue]);


  const [analyzingProduct, setAnalyzingProduct] = useState<Product | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<VisualAnalysisResult | null>(null);
  const [editedAnalysis, setEditedAnalysis] = useState<Partial<VisualAnalysisResult>>({});


  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newProductName, setNewProductName] = useState("");
  const [newProductSku, setNewProductSku] = useState("");
  const [newProductGroup, setNewProductGroup] = useState<UseGroup>("road_running");
  const [newProductPrice, setNewProductPrice] = useState(120);
  const [newProductColor, setNewProductColor] = useState("Black");
  const [newProductMaterial, setNewProductMaterial] = useState("Engineered Mesh");
  const [newProductCushion, setNewProductCushion] = useState<AttributeLevel>("medium");
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);


  const [productForImage, setProductForImage] = useState<Product | null>(null);
  const [imagePublicUrl, setImagePublicUrl] = useState("");
  const [imageSourcePageUrl, setImageSourcePageUrl] = useState("");
  const [imagePhotographer, setImagePhotographer] = useState("");
  const [imageLicense, setImageLicense] = useState<"pexels" | "unsplash">("pexels");
  const [imageAltText, setImageAltText] = useState("");


  const [productForVariant, setProductForVariant] = useState<Product | null>(null);
  const [variantSize, setVariantSize] = useState(42);
  const [variantStockStatus, setVariantStockStatus] = useState<StockStatus>("in_stock");

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  const handleAddImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productForImage) return;

    try {
      const res = await fetch(`/api/catalog/products/${productForImage.id}/images`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          storagePath: `products/${productForImage.slug || "custom"}.jpg`,
          publicUrl: imagePublicUrl.trim(),
          sourcePageUrl: imageSourcePageUrl.trim(),
          photographer: imagePhotographer.trim(),
          sourceLicense: imageLicense,
          altText: imageAltText.trim(),
          isPrimary: true,
        }),
      });

      if (res.status === 401 || res.status === 403) {
        showToast("Owner authentication required to add product images.");
        setIsAuthModalOpen(true);
        return;
      }

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        showToast(err?.error || "Could not attach image");
        return;
      }

      const json = await res.json();
      const newImg = json.image;
      const updated: Product = {
        ...productForImage,
        images: [
          {
            id: newImg?.id || `img_${Date.now()}`,
            productId: productForImage.id,
            storagePath: newImg?.storage_path || "",
            publicUrl: newImg?.public_url || imagePublicUrl.trim(),
            sourcePageUrl: newImg?.source_page_url || imageSourcePageUrl.trim(),
            photographer: newImg?.photographer || imagePhotographer.trim(),
            photographerProfileUrl: newImg?.photographer_profile_url || null,
            sourceLicense: newImg?.source_license || imageLicense,
            retrievedAt: newImg?.retrieved_at || new Date().toISOString(),
            altText: newImg?.alt_text || imageAltText.trim(),
            focalPointX: null,
            focalPointY: null,
            isPrimary: true,
          },
          ...productForImage.images.filter((i) => !i.isPrimary),
        ],
      };

      setProducts((prev) => prev.map((p) => (p.id === productForImage.id ? updated : p)));
      onUpdateProduct?.(updated);
      showToast(`Licensed image attached with provenance for ${productForImage.name}`);
      await refreshCatalogue();
      setProductForImage(null);
      setImagePublicUrl("");
      setImageSourcePageUrl("");
      setImagePhotographer("");
      setImageAltText("");
    } catch {
      showToast("Network error attaching image");
    }
  };

  const handleAddVariant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productForVariant) return;

    try {
      const res = await fetch(`/api/catalog/products/${productForVariant.id}/variants`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          size: variantSize,
          stockStatus: variantStockStatus,
        }),
      });

      if (res.status === 401 || res.status === 403) {
        showToast("Owner authentication required to add variants.");
        setIsAuthModalOpen(true);
        return;
      }

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        showToast(err?.error || "Could not add variant");
        return;
      }

      const currentSizes = productForVariant.availableSizes || [];
      const updatedSizes = currentSizes.includes(variantSize)
        ? currentSizes
        : [...currentSizes, variantSize].sort((a, b) => a - b);

      const updated: Product = {
        ...productForVariant,
        availableSizes: updatedSizes,
        stockStatus: variantStockStatus === "in_stock" ? "in_stock" : productForVariant.stockStatus,
      };

      setProducts((prev) => prev.map((p) => (p.id === productForVariant.id ? updated : p)));
      onUpdateProduct?.(updated);
      showToast(`Added variant EU ${variantSize} for ${productForVariant.name}`);
      await refreshCatalogue();
      setProductForVariant(null);
    } catch {
      showToast("Network error adding variant");
    }
  };

  const handleToggleStock = async (productId: string) => {
    const target = products.find((p) => p.id === productId);
    if (!target) return;
    const nextStock: StockStatus =
      target.stockStatus === "in_stock"
        ? "low_stock"
        : target.stockStatus === "low_stock"
        ? "out_of_stock"
        : "in_stock";

    try {
      const res = await fetch(`/api/catalog/products/${productId}`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify({ stockStatus: nextStock }),
      });

      if (res.status === 401 || res.status === 403) {
        showToast("Owner authentication required to change stock status.");
        setIsAuthModalOpen(true);
        return;
      }
      if (!res.ok) {
        const errorBody = await res.json().catch(() => null);
        showToast(errorBody?.error || "Could not update stock status");
        return;
      }

      const updated: Product = { ...target, stockStatus: nextStock };
      setProducts((prev) => prev.map((p) => (p.id === productId ? updated : p)));
      onUpdateProduct?.(updated);
      showToast(`Updated stock status for ${target.name} to ${nextStock.replace("_", " ")}`);
    } catch {
      showToast("Network error updating stock status");
    }
  };

  const handleToggleArchive = async (productId: string) => {
    const target = products.find((p) => p.id === productId);
    if (!target) return;
    const nextStatus: ProductStatus = target.status === "active" ? "archived" : "active";

    try {
      const res = await fetch(`/api/catalog/products/${productId}`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify({ status: nextStatus }),
      });

      if (res.status === 401 || res.status === 403) {
        showToast("Owner authentication required to archive/restore silhouettes.");
        setIsAuthModalOpen(true);
        return;
      }
      if (!res.ok) {
        const errorBody = await res.json().catch(() => null);
        showToast(errorBody?.error || "Could not change product status");
        return;
      }

      const updated: Product = { ...target, status: nextStatus };
      setProducts((prev) => prev.map((p) => (p.id === productId ? updated : p)));
      onUpdateProduct?.(updated);
      showToast(`Product ${target.name} marked as ${nextStatus}`);
    } catch {
      showToast("Network error changing product status");
    }
  };

  const handleSavePrice = async (productId: string) => {
    if (editPrice <= 0) return;
    const target = products.find((p) => p.id === productId);
    if (!target) return;

    try {
      const res = await fetch(`/api/catalog/products/${productId}`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify({ priceAmount: editPrice }),
      });

      if (res.status === 401 || res.status === 403) {
        showToast("Owner authentication required to update product pricing.");
        setIsAuthModalOpen(true);
        return;
      }
      if (!res.ok) {
        const errorBody = await res.json().catch(() => null);
        showToast(errorBody?.error || "Could not update price");
        return;
      }

      const updated = { ...target, priceAmount: editPrice };
      setProducts((prev) => prev.map((p) => (p.id === productId ? updated : p)));
      onUpdateProduct?.(updated);
      showToast(`Updated price for ${target.name} to $${editPrice} USD`);
      setEditingId(null);
    } catch {
      showToast("Network error updating price");
    }
  };

  const handleOpenVisualAnalysis = async (product: Product) => {
    setAnalyzingProduct(product);
    setAnalysisResult(null);
    setEditedAnalysis({});
    setIsAnalyzing(true);

    try {
      const res = await fetch("/api/catalog/analyze-image", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ productId: product.id }),
      });
      const data = await res.json();
      if (res.status === 401 || res.status === 403) {
        showToast("Owner authentication required to analyze product images.");
        setIsAuthModalOpen(true);
        return;
      }
      if (data.success) {
        setAnalysisResult(data.data);
        setEditedAnalysis(data.data);
      } else {
        showToast(data.error || "Failed to analyze image");
      }
    } catch {
      showToast("Network error executing visual analysis");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleApproveVisualAnalysis = async () => {
    if (!analyzingProduct || !analysisResult) return;

    const payload = {
      productId: analyzingProduct.id,
      primaryColor: editedAnalysis.primaryColor || analyzingProduct.primaryColor,
      secondaryColors: editedAnalysis.secondaryColors || analyzingProduct.secondaryColors,
      styleTags: editedAnalysis.styleTags || analyzingProduct.visualStyleTags,
      ankleProfile: editedAnalysis.ankleProfile || analyzingProduct.ankleProfile,
      closureType: editedAnalysis.closureType || analyzingProduct.closureType,
      apparentMaterials: editedAnalysis.apparentMaterials || [analyzingProduct.upperMaterial],
      silhouette: editedAnalysis.silhouette || `${analyzingProduct.useGroup} silhouette`,
      confidence: analysisResult.confidence || 0.95,
    };

    try {
      const res = await fetch("/api/catalog/approve-visual-analysis", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });

      if (res.status === 401 || res.status === 403) {
        showToast("Owner authentication required to approve visual attributes.");
        setIsAuthModalOpen(true);
        return;
      }
      if (!res.ok) {
        const errorBody = await res.json().catch(() => null);
        showToast(errorBody?.error || "Could not approve visual attributes");
        return;
      }

      const updated: Product = {
        ...analyzingProduct,
        primaryColor: payload.primaryColor,
        secondaryColors: payload.secondaryColors,
        visualStyleTags: payload.styleTags,
        ankleProfile: payload.ankleProfile as "low" | "mid" | "high",
        closureType: payload.closureType,
      };

      setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      onUpdateProduct?.(updated);
      showToast(`Approved visual analysis for ${updated.name} (owner_reviewed = true)`);
      setAnalyzingProduct(null);
    } catch {
      showToast("Network error saving visual analysis approval");
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProductName.trim() || !newProductSku.trim()) return;

    const payload = {
      name: newProductName.trim(),
      sku: newProductSku.trim().toUpperCase(),
      useGroup: newProductGroup,
      priceAmount: newProductPrice,
      primaryColor: newProductColor.trim(),
      upperMaterial: newProductMaterial.trim(),
      cushioningLevel: newProductCushion,
    };

    try {
      const res = await fetch("/api/catalog/products", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });

      if (res.status === 401 || res.status === 403) {
        showToast("Owner authentication required to create new silhouettes.");
        setIsAuthModalOpen(true);
        return;
      }

      if (!res.ok) {
        const errorBody = await res.json().catch(() => null);
        showToast(errorBody?.error || "Could not create product");
        return;
      }

      const created = await res.json().catch(() => null);
      const createdId = created?.productId || `prod_custom_${Date.now()}`;
      const createdSlug = created?.slug || newProductName.toLowerCase().replace(/\s+/g, "-");

      const newShoe: Product = {
        id: createdId,
        slug: createdSlug,
        sku: newProductSku.trim().toUpperCase(),
        name: newProductName.trim(),
        status: "draft",
        useGroup: newProductGroup,
        description: "",
        priceAmount: newProductPrice,
        currency: "USD",
        genderFit: "unisex",
        availableSizes: [],
        primaryColor: newProductColor.trim(),
        secondaryColors: [],
        upperMaterial: newProductMaterial.trim(),
        outsoleMaterial: "unknown",
        closureType: "unknown",
        ankleProfile: "unknown",
        toeShape: "unknown",
        weightGrams: null,
        cushioningLevel: newProductCushion,
        supportLevel: "unknown",
        flexibilityLevel: "unknown",
        gripLevel: "unknown",
        breathable: null,
        waterResistant: null,
        bestFor: [],
        notRecommendedFor: [],
        visualStyleTags: [],
        stockStatus: "out_of_stock",
        images: [],
        approvedVisualAttributes: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setProducts((prev) => [newShoe, ...prev]);
      await refreshCatalogue();
      onUpdateProduct?.(newShoe);
      showToast(`Added "${newShoe.name}" as a draft. Add a licensed image before publishing.`);
      setIsAddModalOpen(false);
      setNewProductName("");
      setNewProductSku("");
    } catch {
      showToast("Network error creating product");
    }
  };

  const filteredProducts = products.filter((p) => {
    const matchesGroup = selectedGroup === "all" || p.useGroup === selectedGroup;
    const matchesSearch =
      searchQuery === "" ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.primaryColor.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesGroup && matchesSearch;
  });

  return (
    <div className="bg-[#FFFFFF] rounded-md border border-[#CFC0AE] overflow-hidden">

      <div className="p-5 border-b border-[#CFC0AE] bg-[#FAF8F3] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-[#5D704F]" />
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#667052]">
              Store Inventory Control
            </span>
          </div>
          <h3 className="text-base font-bold text-[#2B2722]">
            Catalogue Management ({products.length} Products)
          </h3>
          <p className="text-xs text-[#6F655B] mt-0.5">
            {isOwner
              ? "Owner CRUD controls: adjust pricing, toggle stock availability, trigger Gemini image analysis, and manage archival."
              : "Public reviewer view: inspect verified specifications, ground truth prices, and silhouette profiles in read-only mode."}
          </p>
        </div>


        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            placeholder="Search by name, SKU, or color..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[#FFFFFF] border border-[#CFC0AE] text-xs text-[#2B2722] placeholder-[#8A7B6A] focus:outline-none focus:border-[#A44A2F]"
          />

          <select
            value={selectedGroup}
            onChange={(e) => setSelectedGroup(e.target.value as UseGroup | "all")}
            className="px-3 py-1.5 rounded-lg bg-[#FFFFFF] border border-[#CFC0AE] text-xs text-[#2B2722] focus:outline-none focus:border-[#A44A2F]"
          >
            <option value="all">All Use Groups</option>
            {Object.entries(USE_GROUP_CONFIG).map(([id, meta]) => (
              <option key={id} value={id}>
                {meta.label}
              </option>
            ))}
          </select>

          {isOwner ? (
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="px-3.5 py-1.5 rounded-lg bg-[#A44A2F] hover:bg-[#853722] text-white text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
            >
              + Add Silhouette
            </button>
          ) : (
            <button
              type="button"
              onClick={onRequestOwnerLogin}
              className="px-3.5 py-1.5 rounded-lg bg-[#FAF8F3] text-[#6F655B] hover:text-[#2B2722] border border-[#CFC0AE] text-xs font-medium transition-colors"
              title="Sign in as Owner to add products"
            >
              🔒 + Add Silhouette (Owner)
            </button>
          )}
        </div>
      </div>


      {!isOwner && (
        <div className="p-3.5 mx-5 mt-4 rounded-md bg-[#FAF8F3] border border-[#CFC0AE] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-[#5D704F]" />
            <span className="text-[#6F655B]">
              <strong className="text-[#2B2722]">Public Reviewer — Read Only:</strong> The product catalogue is in read-only mode for evaluation. Adding products, editing prices, toggling stock, attaching photos, and running visual analysis require Boutique Owner sign-in.
            </span>
          </div>
          {onRequestOwnerLogin && (
            <button
              type="button"
              onClick={onRequestOwnerLogin}
              className="px-3 py-1.5 rounded-md bg-[#A44A2F] hover:bg-[#853722] text-white font-semibold whitespace-nowrap transition-colors self-start sm:self-auto"
            >
              Sign In as Owner
            </button>
          )}
        </div>
      )}


      {notification && (
        <div className="px-5 py-2.5 bg-[#A44A2F]/20 border-b border-[#A44A2F]/30 text-xs text-[#667052] flex items-center justify-between animate-fade-in">
          <span>{notification}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-white hover:text-[#2B2722]"
          >
            ✕
          </button>
        </div>
      )}


      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-[#6F655B]">
          <thead className="bg-[#FAF8F3] text-[#2B2722] uppercase text-[10px] tracking-wider border-b border-[#CFC0AE]">
            <tr>
              <th scope="col" className="py-3.5 px-4">Shoe</th>
              <th scope="col" className="py-3.5 px-4">SKU &amp; Group</th>
              <th scope="col" className="py-3.5 px-4">Price (USD)</th>
              <th scope="col" className="py-3.5 px-4">Sizes &amp; Cushion</th>
              <th scope="col" className="py-3.5 px-4">Stock Status</th>
              <th scope="col" className="py-3.5 px-4">Visual Provenance</th>
              <th scope="col" className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#CFC0AE]">
            {filteredProducts.map((product) => {
              const groupLabel = USE_GROUP_CONFIG[product.useGroup]?.shortLabel || product.useGroup;
              const isEditing = editingId === product.id;

              return (
                <tr key={product.id} className="hover:bg-[#EFE5D8]/50 transition-colors">

                  <td className="py-3 px-4 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg overflow-hidden relative bg-[#FAF8F3] border border-[#CFC0AE] shrink-0">
                      {product.images[0] ? (
                        <Image
                          src={product.images[0].publicUrl}
                          alt={product.images[0].altText}
                          fill
                          sizes="40px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] text-[#8A7B6A]">
                          IMG
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-[#2B2722] block">
                          {product.name}
                        </span>
                        {isOwner ? (
                          <button type="button" onClick={() => setFactsProduct(product)} className="text-[#A44A2F] hover:underline text-[11px]">Edit details</button>
                        ) : (
                          <button type="button" onClick={() => setFactsProduct(product)} className="text-[#5D704F] hover:underline text-[11px] font-medium">View catalogue facts</button>
                        )}
                        {product.status !== "active" && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#E59048]/20 text-[#E59048] border border-[#E59048]/40">
                            {product.status.toUpperCase()}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-[#8A7B6A]">
                        {product.primaryColor} • {product.genderFit}
                      </span>
                    </div>
                  </td>


                  <td className="py-3 px-4">
                    <span className="font-mono text-[11px] text-[#667052] block">
                      {product.sku}
                    </span>
                    <span className="text-[11px] text-[#6F655B]">
                      {groupLabel}
                    </span>
                  </td>


                  <td className="py-3 px-4">
                    {isOwner ? (
                      isEditing ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            value={editPrice}
                            onChange={(e) => setEditPrice(Number(e.target.value))}
                            className="w-16 px-2 py-1 rounded bg-[#FAF8F3] border border-[#A44A2F] text-[#2B2722] text-xs"
                            min={20}
                            max={600}
                          />
                          <button
                            type="button"
                            onClick={() => handleSavePrice(product.id)}
                            className="px-2 py-1 rounded bg-[#5D704F] text-white text-[10px] font-semibold"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#2B2722]">
                            ${product.priceAmount}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(product.id);
                              setEditPrice(product.priceAmount);
                            }}
                            className="text-[10px] text-[#A44A2F] hover:underline"
                          >
                            Edit
                          </button>
                        </div>
                      )
                    ) : (
                      <span className="font-bold text-[#2B2722]">
                        ${product.priceAmount} USD
                      </span>
                    )}
                  </td>

                  <td className="py-3 px-4">
                    <span className="text-[11px] font-mono text-[#2B2722]">
                      {product.availableSizes.length ? `EU ${product.availableSizes.join(", ")}` : "No available sizes"}
                    </span>
                    <span className="text-[10px] text-[#8A7B6A] block capitalize">
                      {product.cushioningLevel} cushion • {product.upperMaterial}
                    </span>
                  </td>


                  <td className="py-3 px-4">
                    {isOwner ? (
                      <button
                        type="button"
                        onClick={() => handleToggleStock(product.id)}
                        className={`text-[10px] font-semibold px-2.5 py-1 rounded-full uppercase tracking-wider transition-opacity hover:opacity-80 ${
                          product.stockStatus === "in_stock"
                            ? "bg-[#5D704F]/15 text-[#5D704F] border border-[#5D704F]/30"
                            : product.stockStatus === "low_stock"
                            ? "bg-[#E59048]/15 text-[#E59048] border border-[#E59048]/30"
                            : "bg-[#E5484D]/15 text-[#E5484D] border border-[#E5484D]/30"
                        }`}
                      >
                        {product.stockStatus.replace("_", " ")}
                      </button>
                    ) : (
                      <span
                        className={`text-[10px] font-semibold px-2.5 py-1 rounded-full uppercase tracking-wider inline-block ${
                          product.stockStatus === "in_stock"
                            ? "bg-[#5D704F]/15 text-[#5D704F] border border-[#5D704F]/30"
                            : product.stockStatus === "low_stock"
                            ? "bg-[#E59048]/15 text-[#E59048] border border-[#E59048]/30"
                            : "bg-[#E5484D]/15 text-[#E5484D] border border-[#E5484D]/30"
                        }`}
                      >
                        {product.stockStatus.replace("_", " ")}
                      </span>
                    )}
                  </td>


                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => handleOpenVisualAnalysis(product)}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-[#FAF8F3] hover:bg-[#E4D7C7] text-[10px] text-[#667052] border border-[#CFC0AE] transition-colors"
                      title={isOwner ? "Inspect licensed photo and run Gemini visual attribute analysis" : "Inspect licensed photo and verified visual attributes"}
                    >
                      <span>🔍 {isOwner ? "Gemini Visuals" : "Visual Specs"}</span>
                    </button>
                  </td>


                  <td className="py-3 px-4 text-right">
                    {isOwner ? (
                      product.status === "draft" ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setProductForImage(product);
                              setImagePublicUrl("");
                              setImageSourcePageUrl("");
                              setImagePhotographer("");
                              setImageAltText(`Boutique silhouette ${product.name}`);
                            }}
                            className="px-2 py-1 rounded bg-[#FAF8F3] hover:bg-[#E4D7C7] text-[10px] text-[#667052] border border-[#CFC0AE]"
                            title="Attach licensed photo with provenance metadata"
                          >
                            + Image
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setProductForVariant(product);
                              setVariantSize(42);
                            }}
                            className="px-2 py-1 rounded bg-[#FAF8F3] hover:bg-[#E4D7C7] text-[10px] text-[#667052] border border-[#CFC0AE]"
                            title="Add inventory size variant"
                          >
                            + Size
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleArchive(product.id)}
                            className="px-2.5 py-1 rounded bg-[#5D704F] hover:bg-[#119e5e] text-white text-[10px] font-semibold transition-colors"
                            title="Publish draft to active catalogue"
                          >
                            Publish
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleToggleArchive(product.id)}
                          className="px-2.5 py-1 rounded bg-[#FAF8F3] hover:bg-[#E4D7C7] text-xs text-[#6F655B] hover:text-[#2B2722] border border-[#CFC0AE] transition-colors"
                        >
                          {product.status === "active" ? "Archive" : "Restore"}
                        </button>
                      )
                    ) : (
                      <span className="text-[11px] font-medium text-[#8A7B6A]">
                        {product.status === "active" ? "Active" : product.status === "draft" ? "Draft" : "Archived"}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>


      {analyzingProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="visual-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
        >
          <div className="relative w-full max-w-2xl bg-[#FFFFFF] rounded-md border border-[#CFC0AE] shadow-2xl flex flex-col overflow-hidden">

            <div className="p-5 border-b border-[#CFC0AE] bg-[#FAF8F3] flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2 h-2 rounded-full bg-[#A44A2F]" />
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#667052]">
                    One-Time Image Analysis (Milestone 7 #2)
                  </span>
                </div>
                <h3 id="visual-modal-title" className="text-lg font-bold text-[#2B2722]">
                  Visual Attribute Review: {analyzingProduct.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAnalyzingProduct(null)}
                className="p-1.5 rounded-lg bg-[#FAF8F3] text-[#6F655B] hover:text-white border border-[#CFC0AE]"
              >
                ✕
              </button>
            </div>


            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">

              <div className="flex gap-4 items-start bg-[#FAF8F3] p-3 rounded-md border border-[#CFC0AE]">
                <div className="relative w-28 aspect-[4/3] rounded-lg overflow-hidden shrink-0 border border-[#CFC0AE]">
                  {analyzingProduct.images[0] && (
                    <Image
                      src={analyzingProduct.images[0].publicUrl}
                      alt={analyzingProduct.images[0].altText}
                      fill
                      sizes="120px"
                      className="object-cover"
                    />
                  )}
                </div>
                <div className="text-xs text-[#6F655B] space-y-1">
                  <p className="font-semibold text-[#2B2722]">{analyzingProduct.name}</p>
                  <p>Photo: {analyzingProduct.images[0]?.photographer || "Curated"}</p>
                  <p>Licence: {analyzingProduct.images[0]?.sourceLicense ? analyzingProduct.images[0].sourceLicense.toUpperCase() + " License" : "Pexels License"}</p>
                  <p className="text-[11px] text-[#8A7B6A]">
                    Provenance: Stored authentic photograph. Analyzed once and approved by owner.
                  </p>
                </div>
              </div>

              {isAnalyzing ? (
                <div className="py-10 text-center space-y-3">
                  <div className="w-8 h-8 border-2 border-[#A44A2F] border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs text-[#6F655B]">
                    Running Gemini Vision classifier &amp; extracting visual attributes...
                  </p>
                </div>
              ) : analysisResult ? (
                <div className="space-y-4">

                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#5D704F]/15 text-[#5D704F] border border-[#5D704F]/30 text-[11px] font-semibold">
                      Confidence: {(analysisResult.confidence * 100).toFixed(0)}%
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#A44A2F]/15 text-[#A44A2F] border border-[#A44A2F]/30 text-[11px] font-mono">
                      {analysisResult.modelUsed}
                    </span>
                  </div>


                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <label className="block font-semibold text-[#6F655B] mb-1">
                        Silhouette Classification
                      </label>
                      <input
                        type="text"
                        value={editedAnalysis.silhouette || ""}
                        onChange={(e) =>
                          setEditedAnalysis((prev) => ({ ...prev, silhouette: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[#2B2722] text-xs focus:border-[#A44A2F] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-[#6F655B] mb-1">
                        Primary Color
                      </label>
                      <input
                        type="text"
                        value={editedAnalysis.primaryColor || ""}
                        onChange={(e) =>
                          setEditedAnalysis((prev) => ({ ...prev, primaryColor: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[#2B2722] text-xs focus:border-[#A44A2F] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-[#6F655B] mb-1">
                        Secondary Colors (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={(editedAnalysis.secondaryColors || []).join(", ")}
                        onChange={(e) =>
                          setEditedAnalysis((prev) => ({
                            ...prev,
                            secondaryColors: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                          }))
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[#2B2722] text-xs focus:border-[#A44A2F] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-[#6F655B] mb-1">
                        Closure Type
                      </label>
                      <input
                        type="text"
                        value={editedAnalysis.closureType || ""}
                        onChange={(e) =>
                          setEditedAnalysis((prev) => ({ ...prev, closureType: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[#2B2722] text-xs focus:border-[#A44A2F] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-[#6F655B] mb-1">
                        Ankle Profile
                      </label>
                      <select
                        value={editedAnalysis.ankleProfile || "low"}
                        onChange={(e) =>
                          setEditedAnalysis((prev) => ({
                            ...prev,
                            ankleProfile: e.target.value as "low" | "mid" | "high" | "unknown",
                          }))
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[#2B2722] text-xs focus:border-[#A44A2F] focus:outline-none"
                      >
                        <option value="low">Low</option>
                        <option value="mid">Mid</option>
                        <option value="high">High</option>
                        <option value="unknown">Unknown</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-[#6F655B] mb-1">
                        Visual Style Tags (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={(editedAnalysis.styleTags || []).join(", ")}
                        onChange={(e) =>
                          setEditedAnalysis((prev) => ({
                            ...prev,
                            styleTags: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                          }))
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[#2B2722] text-xs focus:border-[#A44A2F] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              ) : null}
            </div>


            <div className="p-4 border-t border-[#CFC0AE] bg-[#FAF8F3] flex items-center justify-between">
              <p className="text-[11px] text-[#6F655B]">
                {isOwner
                  ? "Owner review required before visual attributes become authoritative catalogue claims."
                  : "Read-only view of verified visual attributes."}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAnalyzingProduct(null)}
                  className="px-4 py-2 rounded-md bg-[#FFFFFF] text-[#6F655B] hover:text-[#2B2722] text-xs font-semibold border border-[#CFC0AE]"
                >
                  {isOwner ? "Cancel" : "Close"}
                </button>
                {isOwner && (
                  <button
                    type="button"
                    onClick={handleApproveVisualAnalysis}
                    disabled={isAnalyzing || !analysisResult}
                    className="px-4 py-2 rounded-md bg-[#5D704F] hover:bg-[#0EA25F] text-white text-xs font-semibold transition-colors disabled:opacity-50"
                  >
                    ✓ Approve &amp; Save Attributes
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}


      {isAddModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
        >
          <div className="relative w-full max-w-lg bg-[#FFFFFF] rounded-md border border-[#CFC0AE] shadow-2xl flex flex-col overflow-hidden">
            <div className="p-5 border-b border-[#CFC0AE] bg-[#FAF8F3] flex items-center justify-between">
              <div>
                <h3 id="add-modal-title" className="text-base font-bold text-[#2B2722]">
                  Add New Silhouette to Boutique
                </h3>
                <p className="text-xs text-[#6F655B]">
                  Create an active catalogue record with complete specifications.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-lg bg-[#FAF8F3] text-[#6F655B] hover:text-white border border-[#CFC0AE]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="new-product-name" className="block font-semibold text-[#6F655B] mb-1">Model Name</label>
                  <input
                    id="new-product-name"
                    type="text"
                    required
                    placeholder="e.g. Apex Runner"
                    value={newProductName}
                    onChange={(e) => setNewProductName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[#2B2722] focus:border-[#A44A2F] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="new-product-sku" className="block font-semibold text-[#6F655B] mb-1">SKU</label>
                  <input
                    id="new-product-sku"
                    type="text"
                    required
                    placeholder="KG-RUN-04"
                    value={newProductSku}
                    onChange={(e) => setNewProductSku(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[#2B2722] uppercase font-mono focus:border-[#A44A2F] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="new-product-group" className="block font-semibold text-[#6F655B] mb-1">Use Group</label>
                  <select
                    id="new-product-group"
                    value={newProductGroup}
                    onChange={(e) => setNewProductGroup(e.target.value as UseGroup)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[#2B2722] focus:border-[#A44A2F] focus:outline-none"
                  >
                    {Object.entries(USE_GROUP_CONFIG).map(([id, meta]) => (
                      <option key={id} value={id}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="new-product-price" className="block font-semibold text-[#6F655B] mb-1">Price ($ USD)</label>
                  <input
                    id="new-product-price"
                    type="number"
                    required
                    min={20}
                    max={500}
                    value={newProductPrice}
                    onChange={(e) => setNewProductPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[#2B2722] focus:border-[#A44A2F] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="new-product-color" className="block font-semibold text-[#6F655B] mb-1">Primary Color</label>
                  <input
                    id="new-product-color"
                    type="text"
                    required
                    placeholder="e.g. Navy"
                    value={newProductColor}
                    onChange={(e) => setNewProductColor(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[#2B2722] focus:border-[#A44A2F] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="new-product-cushioning" className="block font-semibold text-[#6F655B] mb-1">Cushioning Level</label>
                  <select
                    id="new-product-cushioning"
                    value={newProductCushion}
                    onChange={(e) => setNewProductCushion(e.target.value as AttributeLevel)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[#2B2722] focus:border-[#A44A2F] focus:outline-none"
                  >
                    <option value="low">Low (Firm ground feel)</option>
                    <option value="medium">Medium (Balanced)</option>
                    <option value="high">High (Plush cushion)</option>
                  </select>
                </div>

                <div className="col-span-2">
                  <label htmlFor="new-product-material" className="block font-semibold text-[#6F655B] mb-1">Upper Material</label>
                  <input
                    id="new-product-material"
                    type="text"
                    required
                    placeholder="e.g. Engineered Jacquard Mesh"
                    value={newProductMaterial}
                    onChange={(e) => setNewProductMaterial(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[#2B2722] focus:border-[#A44A2F] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#CFC0AE]">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-md bg-[#FAF8F3] text-[#6F655B] hover:text-white border border-[#CFC0AE]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-md bg-[#A44A2F] hover:bg-[#853722] text-white font-semibold transition-colors"
                >
                  Create Silhouette
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {productForImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="image-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
        >
          <div className="relative w-full max-w-lg bg-[#FFFFFF] rounded-md border border-[#CFC0AE] shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-[#CFC0AE] bg-[#FAF8F3] flex items-center justify-between">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#667052] block mb-0.5">
                  Provenance Gate
                </span>
                <h3 id="image-modal-title" className="text-base font-bold text-[#2B2722]">
                  Attach Licensed Image: {productForImage.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setProductForImage(null)}
                className="p-1.5 rounded-lg bg-[#FAF8F3] text-[#6F655B] hover:text-white border border-[#CFC0AE]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddImage} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#6F655B] mb-1">Image Public URL (Direct image link)</label>
                <input
                  type="url"
                  required
                  placeholder="https://images.pexels.com/photos/..."
                  value={imagePublicUrl}
                  onChange={(e) => setImagePublicUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[#2B2722] focus:border-[#A44A2F] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#6F655B] mb-1">Source Page URL (Provenance reference)</label>
                <input
                  type="url"
                  required
                  placeholder="https://www.pexels.com/photo/..."
                  value={imageSourcePageUrl}
                  onChange={(e) => setImageSourcePageUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[#2B2722] focus:border-[#A44A2F] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#6F655B] mb-1">Photographer Credit</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Jane Doe"
                    value={imagePhotographer}
                    onChange={(e) => setImagePhotographer(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[#2B2722] focus:border-[#A44A2F] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#6F655B] mb-1">Source License</label>
                  <select
                    value={imageLicense}
                    onChange={(e) => setImageLicense(e.target.value as "pexels" | "unsplash")}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[#2B2722] focus:border-[#A44A2F] focus:outline-none"
                  >
                    <option value="pexels">Pexels License</option>
                    <option value="unsplash">Unsplash License</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#6F655B] mb-1">Accessibility Alt Text</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Navy low-profile running sneaker on concrete"
                  value={imageAltText}
                  onChange={(e) => setImageAltText(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[#2B2722] focus:border-[#A44A2F] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#CFC0AE]">
                <button
                  type="button"
                  onClick={() => setProductForImage(null)}
                  className="px-4 py-2 rounded-md bg-[#FAF8F3] text-[#6F655B] hover:text-white border border-[#CFC0AE]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-md bg-[#A44A2F] hover:bg-[#853722] text-white font-semibold transition-colors"
                >
                  Attach Image
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {productForVariant && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="variant-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
        >
          <div className="relative w-full max-w-sm bg-[#FFFFFF] rounded-md border border-[#CFC0AE] shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-[#CFC0AE] bg-[#FAF8F3] flex items-center justify-between">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#667052] block mb-0.5">
                  Inventory Control
                </span>
                <h3 id="variant-modal-title" className="text-base font-bold text-[#2B2722]">
                  Add Size Variant: {productForVariant.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setProductForVariant(null)}
                className="p-1.5 rounded-lg bg-[#FAF8F3] text-[#6F655B] hover:text-white border border-[#CFC0AE]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddVariant} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#6F655B] mb-1">EU Shoe Size</label>
                <input
                  type="number"
                  required
                  min={35}
                  max={50}
                  step={0.5}
                  value={variantSize}
                  onChange={(e) => setVariantSize(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[#2B2722] focus:border-[#A44A2F] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#6F655B] mb-1">Initial Stock Availability</label>
                <select
                  value={variantStockStatus}
                  onChange={(e) => setVariantStockStatus(e.target.value as StockStatus)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#CFC0AE] text-[#2B2722] focus:border-[#A44A2F] focus:outline-none"
                >
                  <option value="in_stock">In Stock</option>
                  <option value="low_stock">Low Stock</option>
                  <option value="out_of_stock">Out of Stock</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#CFC0AE]">
                <button
                  type="button"
                  onClick={() => setProductForVariant(null)}
                  className="px-4 py-2 rounded-md bg-[#FAF8F3] text-[#6F655B] hover:text-white border border-[#CFC0AE]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-md bg-[#A44A2F] hover:bg-[#853722] text-white font-semibold transition-colors"
                >
                  Add Variant
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {factsProduct && (
        <ProductFactsEditor
          product={factsProduct}
          readOnly={!isOwner}
          onRequestOwnerLogin={onRequestOwnerLogin}
          onClose={() => setFactsProduct(null)}
          onSaved={async () => {
            await refreshCatalogue();
            setFactsProduct(null);
            showToast("Product details saved");
          }}
        />
      )}
      <OwnerAuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />
    </div>
  );
}
