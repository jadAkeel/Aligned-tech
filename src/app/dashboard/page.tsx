"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { CATALOGUE_PRODUCTS } from "@/features/catalog/components/catalog-data";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import type {
  DashboardConversation,
  DashboardOverviewMetrics,
} from "@/features/dashboard/dashboard-data";
import { DashboardOverview } from "@/features/dashboard/components/DashboardOverview";
import { ConversationInspector } from "@/features/dashboard/components/ConversationInspector";
import { ProductCatalogManager } from "@/features/dashboard/components/ProductCatalogManager";
import { AssistantSettingsManager } from "@/features/dashboard/components/AssistantSettingsManager";
import { getAuthHeaders, logoutOwner } from "@/lib/auth/client-auth";
import type { Product } from "@/lib/domain/product";
import type { PaginationMetadata } from "@/features/dashboard/components/ConversationInspector";

type DashboardTab = "overview" | "conversations" | "products" | "settings";

export default function DashboardPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const [products, setProducts] = useState<Product[]>(CATALOGUE_PRODUCTS);
  const [conversations, setConversations] = useState<DashboardConversation[]>([]);
  const [overview, setOverview] = useState<DashboardOverviewMetrics | null>(null);
  const [convPagination, setConvPagination] = useState<PaginationMetadata | undefined>(undefined);
  const [dataError, setDataError] = useState<string | null>(null);
  const isOwner = true;
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [conversationSummaryLoading, setConversationSummaryLoading] = useState(true);
  const [conversationDetailsLoadingId, setConversationDetailsLoadingId] = useState<string | null>(null);
  const detailRequestSequence = useRef(0);

  const fetchConversations = useCallback((pageNumber = 1) => {
    setConversationSummaryLoading(true);
    return fetch(`/api/dashboard/conversations?page=${pageNumber}&limit=20&summary=true`, {
      headers: getAuthHeaders(),
    })
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          router.replace("/login");
          throw new Error("Owner session expired.");
        }
        return res.json();
      })
      .then((data) => {
        if (data.success && Array.isArray(data.conversations)) {
          setDataError(null);
          setConversations(data.conversations);
          setOverview(data.overview || null);
          if (data.pagination) {
            setConvPagination(data.pagination);
          }
        } else {
          setDataError(data.error || "Conversation data could not be loaded.");
        }
      })
      .catch(() => {
        setDataError("Conversation data could not be loaded.");
      })
      .finally(() => {
        setConversationSummaryLoading(false);
      });
  }, [router]);

  const fetchConversationDetails = (conversationId: string) => {
    const existing = conversations.find((conversation) => conversation.id === conversationId);
    if (existing?.messages.length) return Promise.resolve();

    const requestSequence = ++detailRequestSequence.current;
    setConversationDetailsLoadingId(conversationId);
    return fetch(`/api/dashboard/conversations?conversationId=${encodeURIComponent(conversationId)}`, {
      headers: getAuthHeaders(),
    })
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          router.replace("/login");
          throw new Error("Owner session expired.");
        }
        return res.json();
      })
      .then((data) => {
        if (!data.success || !Array.isArray(data.conversations) || !data.conversations[0]) {
          throw new Error(data.error || "Conversation details could not be loaded.");
        }
        const details = data.conversations[0] as DashboardConversation;
        setConversations((current) => current.map((conversation) =>
          conversation.id === details.id ? details : conversation
        ));
        if (requestSequence === detailRequestSequence.current) {
          setDataError(null);
        }
      })
      .catch((error: unknown) => {
        if (requestSequence === detailRequestSequence.current) {
          setDataError(error instanceof Error ? error.message : "Conversation details could not be loaded.");
        }
      })
      .finally(() => {
        if (requestSequence === detailRequestSequence.current) {
          setConversationDetailsLoadingId(null);
        }
      });
  };

  useEffect(() => {

    fetch("/api/catalog/products?scope=owner", { headers: getAuthHeaders(), cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.products) && data.products.length > 0) {
          setProducts(data.products);
        }
      })
      .catch(() => {});


    queueMicrotask(() => { void fetchConversations(1); });
  }, [fetchConversations]);

  const handleTabChange = (tab: DashboardTab) => {
    setActiveTab(tab);
  };

  const handleUpdateProduct = (updated: Product) => {
    setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleSignOut = async () => {
    setIsSigningOut(true);
    setDataError(null);

    try {
      await logoutOwner();
      router.replace("/login");
      router.refresh();
    } catch {
      setDataError("Could not sign out. Please try again.");
      setIsSigningOut(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F3] text-[#2B2722]">
      <Header />

      <main id="main-content" tabIndex={-1} className="flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 outline-none">

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#CFC0AE]">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#5D704F]/30 bg-[#5D704F]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#5D704F]">
              <span className="h-2 w-2 rounded-full bg-[#5D704F]" aria-hidden="true" />
              Private owner area
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#2B2722] tracking-tight">
              Boutique Owner Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-[#6F655B] mt-1">
              Review customer conversations, monitor answer quality, and manage the catalogue and assistant settings.
            </p>
          </div>
          <button
            type="button"
            onClick={() => { void handleSignOut(); }}
            disabled={isSigningOut}
            className="self-start rounded-md border border-[#CFC0AE] bg-white px-4 py-2 text-xs font-semibold text-[#6F655B] transition-colors hover:border-[#A44A2F] hover:text-[#A44A2F] disabled:cursor-not-allowed disabled:opacity-60 md:self-auto"
          >
            {isSigningOut ? "Signing out..." : "Sign out"}
          </button>
        </div>


        <div className="flex items-center gap-2 border-b border-[#CFC0AE] pb-px overflow-x-auto text-xs sm:text-sm font-semibold">
          <button
            type="button"
            onClick={() => handleTabChange("overview")}
            className={`px-4 py-3 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "overview"
                ? "border-[#A44A2F] text-[#A44A2F]"
                : "border-transparent text-[#6F655B] hover:text-[#2B2722]"
            }`}
          >
            Overview
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("conversations")}
            className={`px-4 py-3 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "conversations"
                ? "border-[#A44A2F] text-[#A44A2F]"
                : "border-transparent text-[#6F655B] hover:text-[#2B2722]"
            }`}
          >
            Conversations &amp; Scores
          </button>

          <>
              <button
                type="button"
                onClick={() => handleTabChange("products")}
                className={`px-4 py-3 border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === "products"
                    ? "border-[#A44A2F] text-[#A44A2F]"
                    : "border-transparent text-[#6F655B] hover:text-[#2B2722]"
                }`}
              >
                Products ({products.length})
              </button>

              <button
                type="button"
                onClick={() => handleTabChange("settings")}
                className={`px-4 py-3 border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === "settings"
                    ? "border-[#A44A2F] text-[#A44A2F]"
                    : "border-transparent text-[#6F655B] hover:text-[#2B2722]"
                }`}
              >
                Assistant Settings
              </button>
          </>
        </div>


        <div className="pt-2">
          {dataError && (
            <div role="alert" className="mb-4 border border-[#A44A2F] bg-[#F8E4DE] p-3 text-xs text-[#7C2F27]">
              {dataError}
            </div>
          )}
          {activeTab === "overview" && (
            conversationSummaryLoading ? (
              <div role="status" className="border border-[#CFC0AE] bg-white p-8 text-sm text-[#6F655B]">
                Loading conversation health…
              </div>
            ) : (
              <DashboardOverview
                metrics={overview}
              />
            )
          )}

          {activeTab === "conversations" && (
            <ConversationInspector
              conversations={conversations}
              pagination={convPagination}
              isOwner={isOwner}
              loadingConversationId={conversationDetailsLoadingId}
              onConversationSelect={(id) => { void fetchConversationDetails(id); }}
              onPageChange={(page) => { void fetchConversations(page); }}
            />
          )}

          {activeTab === "products" && (
            <ProductCatalogManager
              products={products}
              onUpdateProduct={handleUpdateProduct}
              isOwner={isOwner}
            />
          )}

          {activeTab === "settings" && (
            <AssistantSettingsManager
              isOwner={isOwner}
            />
          )}
        </div>
      </main>

      <Footer />

    </div>
  );
}
