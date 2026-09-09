import Link from "next/link";
import Image from "next/image";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { getReportByToken } from "@/lib/reports/token-service";
import { ReportClientControls } from "./ReportClientControls";
import { ReportFeedbackForm } from "./ReportFeedbackForm";

interface PageProps {
  params: Promise<{ token: string }>;
}

export default async function ReportPage({ params }: PageProps) {
  const resolvedParams = await params;
  const token = resolvedParams.token;

  const report = await getReportByToken(token);

  if (!report) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAF8F3] text-[#2B2722]">
        <Header />
        <main className="flex-1 max-w-2xl mx-auto px-4 py-20 text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-[#CFC0AE] flex items-center justify-center mx-auto text-2xl text-[#6F655B]">
            🔒
          </div>
          <h1 className="text-2xl font-bold text-[#2B2722]">
            Report Not Found or Token Revoked
          </h1>
          <p className="text-sm text-[#6F655B] leading-relaxed">
            This consultation report could not be found or has expired. Reports are accessible only through valid, single-session cryptographic tokens.
          </p>
          <div className="pt-4">
            <Link
              href="/"
              className="px-6 py-2.5 rounded-md bg-[#A44A2F] hover:bg-[#853722] text-white text-xs font-semibold"
            >
              Return to KicksGuide Home
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }


  const asstMessages = report.messages.filter((m) => m.sender === "assistant");
  const allRecommendedProducts = asstMessages.flatMap(
    (m) => m.recommendedProducts || []
  );

  const uniqueProducts = Array.from(
    new Map(allRecommendedProducts.map((p) => [p.id, p])).values()
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F3] text-[#2B2722]">
      <Header />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="bg-[#FFFFFF] p-6 sm:p-8 rounded-md border border-[#CFC0AE] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#5D704F]" />
              <span className="text-xs font-bold uppercase tracking-wider text-[#667052]">
                Conversation report
              </span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#A44A2F]/15 text-[#A44A2F] border border-[#A44A2F]/30 font-medium">
                Login-Free Access
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#2B2722]">
              Sneaker Recommendation Report
            </h1>
            <p className="text-xs sm:text-sm text-[#6F655B] mt-1">
              Generated: {report.createdAt}
            </p>
          </div>

          <ReportClientControls />
        </div>

        <div className="bg-[#FFFFFF] p-6 rounded-md border border-[#CFC0AE]">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#2B2722] mb-4">
            Customer Intent &amp; Structured Constraints
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="p-3 bg-[#FAF8F3] rounded-md border border-[#CFC0AE]">
              <span className="text-[#8A7B6A] block uppercase text-[10px] tracking-wider mb-1">
                Detected Activity
              </span>
              <span className="font-semibold text-[#2B2722]">
                {report.customerSummary.activity}
              </span>
            </div>

            <div className="p-3 bg-[#FAF8F3] rounded-md border border-[#CFC0AE]">
              <span className="text-[#8A7B6A] block uppercase text-[10px] tracking-wider mb-1">
                Requested Size
              </span>
              <span className="font-semibold text-[#2B2722]">
                {report.customerSummary.size}
              </span>
            </div>

            <div className="p-3 bg-[#FAF8F3] rounded-md border border-[#CFC0AE]">
              <span className="text-[#8A7B6A] block uppercase text-[10px] tracking-wider mb-1">
                Budget Ceiling
              </span>
              <span className="font-semibold text-[#5D704F]">
                {report.customerSummary.budget}
              </span>
            </div>

            <div className="p-3 bg-[#FAF8F3] rounded-md border border-[#CFC0AE]">
              <span className="text-[#8A7B6A] block uppercase text-[10px] tracking-wider mb-1">
                Customer Language
              </span>
              <span className="font-semibold text-[#667052]">
                {report.customerSummary.language}
              </span>
            </div>
          </div>

          <div className="mt-4 p-3 bg-[#FAF8F3] rounded-md border border-[#CFC0AE] text-xs">
            <span className="text-[#8A7B6A] uppercase text-[10px] tracking-wider block mb-1">
              Exact Customer Query:
            </span>
            <p className="text-[#2B2722] italic">
              &quot;{report.customerSummary.intent}&quot;
            </p>
          </div>
        </div>

        <div className="bg-[#FFFFFF] p-6 rounded-md border border-[#CFC0AE]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#2B2722]">
              Verified Recommendations ({uniqueProducts.length})
            </h2>
            <span className="text-xs text-[#5D704F] font-medium">
              Loaded from this conversation
            </span>
          </div>

          {uniqueProducts.length === 0 ? (
            <div className="p-6 bg-[#FAF8F3] rounded-md border border-[#CFC0AE] text-center text-xs text-[#6F655B]">
              No product recommendation was recorded for this conversation.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {uniqueProducts.map((product) => (
                <div
                  key={product.id}
                  className="bg-[#FAF8F3] p-4 rounded-md border border-[#CFC0AE] flex flex-col gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-16 h-16 rounded-lg relative overflow-hidden bg-[#FFFFFF] border border-[#CFC0AE] shrink-0">
                      {product.images[0] && (
                        <Image
                          src={product.images[0].publicUrl}
                          alt={product.images[0].altText}
                          fill
                          sizes="64px"
                          className="object-cover"
                        />
                      )}
                    </div>
                    <div>
                      <span className="text-xs font-mono text-[#667052]">
                        {product.sku}
                      </span>
                      <h3 className="font-bold text-sm text-[#2B2722]">
                        {product.name}
                      </h3>
                      <span className="text-xs font-semibold text-[#5D704F]">
                        ${product.priceAmount} USD
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-[#6F655B] leading-relaxed">
                    {product.description}
                  </p>

                  <div className="grid grid-cols-2 gap-2 text-[11px] pt-2 border-t border-[#CFC0AE]">
                    <div>
                      <span className="text-[#8A7B6A] block">Sizes in Stock:</span>
                      <span className="font-mono text-[#2B2722]">
                        EU {product.availableSizes.slice(0, 4).join(", ")}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#8A7B6A] block">Cushioning:</span>
                      <span className="text-[#2B2722] capitalize">
                        {product.cushioningLevel} Stack
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#FFFFFF] p-6 rounded-md border border-[#CFC0AE]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#2B2722]">
                Factual Validation &amp; Scores (R-010, R-016)
              </h2>
              <p className="text-xs text-[#6F655B] mt-0.5">
                Every assistant assertion is checked against Supabase catalogue truth.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-[#5D704F] px-2.5 py-1 rounded bg-[#5D704F]/15 border border-[#5D704F]/30">
                {report.averageAccuracy}% Accuracy
              </span>
              <span className="text-xs font-bold text-[#667052] px-2.5 py-1 rounded bg-[#667052]/15 border border-[#667052]/30">
                {report.averageHallucinationRisk}% Risk
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {asstMessages.map((msg) => (
              <div
                key={msg.id}
                className="p-4 bg-[#FAF8F3] rounded-md border border-[#CFC0AE] space-y-3"
              >
                <div className="text-xs sm:text-sm text-[#2B2722] leading-relaxed">
                  <span className="text-[10px] font-bold text-[#667052] uppercase tracking-wider block mb-1">
                    Assistant Lebanese Arabizi Advice:
                  </span>
                  {msg.text}
                </div>

                {msg.verifiedClaims && msg.verifiedClaims.length > 0 && (
                  <div className="pt-2 border-t border-[#CFC0AE] space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#6F655B] block">
                      Audited Claims:
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {msg.verifiedClaims.map((claim, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-2 rounded bg-[#FFFFFF] border border-[#CFC0AE] text-xs"
                        >
                          <span className="text-[#2B2722] truncate max-w-[220px]">
                            {claim.claimText}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded uppercase ${
                              claim.verdict === "supported"
                                ? "text-[#5D704F] bg-[#5D704F]/10"
                                : "text-[#E5484D] bg-[#E5484D]/10"
                            }`}
                          >
                            {claim.verdict === "supported" ? "✓" : "!"} {claim.verdict}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>


        <ReportFeedbackForm token={token} initialFeedback={report.feedback} />
      </main>

      <Footer />
    </div>
  );
}
