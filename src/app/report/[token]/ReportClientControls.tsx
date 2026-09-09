"use client";

import { useState } from "react";

export function ReportClientControls() {
  const [copied, setCopied] = useState(false);

  const handleCopyLink = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  return (
    <div className="flex items-center gap-3 shrink-0">
      <button
        type="button"
        onClick={handleCopyLink}
        className="px-4 py-2 rounded-md bg-[#FAF8F3] hover:bg-[#E4D7C7] text-[#2B2722] text-xs font-semibold border border-[#CFC0AE] transition-colors focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
      >
        {copied ? "✓ Link Copied!" : "🔗 Share Link"}
      </button>
      <button
        type="button"
        onClick={handlePrint}
        className="px-4 py-2 rounded-md bg-[#A44A2F] hover:bg-[#853722] text-white text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#A44A2F]"
      >
        🖨️ Print / Save PDF
      </button>
    </div>
  );
}
