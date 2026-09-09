import type { CustomerConstraints } from "@/lib/domain";
import type { PipelineExecutionResult } from "@/lib/pipeline/recommendation-engine";
import type { Database } from "../supabase/types";

export type DbConversation = Database["public"]["Tables"]["conversations"]["Row"];
export type DbMessage = Database["public"]["Tables"]["messages"]["Row"];
export type DbMessageRecommendation = Database["public"]["Tables"]["message_recommendations"]["Row"];
export type DbMessageEvaluation = Database["public"]["Tables"]["message_evaluations"]["Row"];
export type DbEvaluationClaim = Database["public"]["Tables"]["evaluation_claims"]["Row"];
export type DbReportLink = Database["public"]["Tables"]["report_links"]["Row"];
export type DbFeedback = Database["public"]["Tables"]["feedback"]["Row"];

export interface PersistChatTurnInput {
  conversationId?: string;
  shareForReview?: boolean;
  userMessage: string;
  constraints: CustomerConstraints;
  result: PipelineExecutionResult;
}

export interface PersistChatTurnResult {
  success: boolean;
  conversationId: string | null;
  persistence: "enabled" | "disabled";
  persisted: boolean;
  error?: string;
}

export interface CreateReportResult {
  success: boolean;
  token?: string;
  conversationId?: string;
  url?: string;
  averageAccuracy?: number;
  averageHallucinationRisk?: number;
  persistence?: "enabled" | "disabled";
  error?: string;
}

export interface FeedbackSubmissionInput {
  token: string;
  rating: number;
  comment?: string;
}

export interface FeedbackSubmissionResult {
  success: boolean;
  error?: string;
}
