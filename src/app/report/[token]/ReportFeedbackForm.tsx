"use client";

import { useState } from "react";

interface ReportFeedbackFormProps {
  token: string;
  initialFeedback?: {
    rating: number;
    comment: string;
    submittedAt: string;
  };
}

export function ReportFeedbackForm({ token, initialFeedback }: ReportFeedbackFormProps) {
  const [rating, setRating] = useState<number>(initialFeedback?.rating || 5);
  const [comment, setComment] = useState(initialFeedback?.comment || "");
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(Boolean(initialFeedback));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch("/api/report", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, rating, comment }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || "Feedback could not be submitted");
      }

      setFeedbackSubmitted(true);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to record feedback");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-[#FFFFFF] p-6 rounded-md border border-[#CFC0AE]">
      <h2 className="text-sm font-bold uppercase tracking-wider text-[#2B2722] mb-2">
        Rate Your Consultation Experience
      </h2>
      <p className="text-xs text-[#6F655B] mb-4">
        Help the boutique evaluate advice quality, Arabizi naturalness, and catalogue fit.
      </p>

      {feedbackSubmitted ? (
        <div className="p-4 bg-[#5D704F]/15 rounded-md border border-[#5D704F]/30 text-xs text-[#5D704F] font-semibold flex items-center gap-2">
          <span>✓ Shukran! Your rating and comments have been recorded.</span>
        </div>
      ) : (
        <form onSubmit={handleFeedbackSubmit} className="space-y-4">
          {submitError && (
            <div className="p-3 bg-[#E5484D]/15 rounded-md border border-[#E5484D]/30 text-xs text-[#E5484D]">
              {submitError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#6F655B] mb-1">
              Overall Rating
            </label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className={`w-9 h-9 rounded-lg border text-sm font-bold transition-colors ${
                    star <= rating
                      ? "bg-[#A44A2F] border-[#A44A2F] text-white"
                      : "bg-[#FAF8F3] border-[#CFC0AE] text-[#8A7B6A]"
                  }`}
                  aria-label={`Rate ${star} out of 5 stars`}
                >
                  ★ {star}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#6F655B] mb-1">
              Comments (Optional)
            </label>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Did the assistant understand your Lebanese Arabizi query? Were the sizes and price recommendations clear?"
              className="w-full p-3 rounded-md bg-[#FAF8F3] border border-[#CFC0AE] text-xs text-[#2B2722] focus:outline-none focus:border-[#A44A2F]"
              maxLength={1000}
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="px-6 py-2.5 rounded-md bg-[#5D704F] hover:bg-[#119e5e] disabled:opacity-50 text-white text-xs font-semibold transition-colors"
          >
            {isSubmitting ? "Submitting..." : "Submit Feedback"}
          </button>
        </form>
      )}
    </div>
  );
}
