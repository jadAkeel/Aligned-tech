import type { ChatMessageItem } from "@/features/chat/components/chat-data";
import {
  getReportByToken as repoGetReportByToken,
  submitReportFeedback as repoSubmitFeedback,
  createReportForConversation as repoCreateReport,
  type StoredReportData,
} from "../persistence/repository";
import { isSupabaseConfigured } from "../supabase/client";
import { generateReportToken, hashToken } from "./token-utils";

export { generateReportToken, hashToken } from "./token-utils";

export type StoredReport = StoredReportData;


const inMemoryReportStore = new Map<string, StoredReport>();


export function createInMemoryReport(
  messages: ChatMessageItem[],
  conversationId = `conv_${Date.now()}`
): StoredReport {
  const token = generateReportToken();
  const tokenHash = hashToken(token);

  const userMessages = messages.filter((m) => m.sender === "customer");
  const asstMessages = messages.filter((m) => m.sender === "assistant");
  const lastUserText = userMessages[userMessages.length - 1]?.text || "Sneaker recommendation inquiry";

  let totalAcc = 0;
  let totalRisk = 0;
  let evaluatedCount = 0;

  for (const m of asstMessages) {
    if (m.evaluation) {
      totalAcc += m.evaluation.accuracy;
      totalRisk += m.evaluation.hallucinationRisk;
      evaluatedCount++;
    }
  }

  const avgAccuracy = evaluatedCount > 0 ? Math.round(totalAcc / evaluatedCount) : 95;
  const avgRisk = evaluatedCount > 0 ? Math.round(totalRisk / evaluatedCount) : 0;

  const report: StoredReport = {
    token,
    tokenHash,
    conversationId,
    sessionId: `sess_${conversationId.slice(0, 8)}`,
    createdAt: new Date().toLocaleString("en-US", { timeZone: "Asia/Beirut" }),
    expiresAt: null,
    isRevoked: false,
    customerSummary: {
      intent: lastUserText,
      language: /[\u0600-\u06FF]/.test(lastUserText) ? "Arabic Script" : "Lebanese Arabizi",
      budget: lastUserText.match(/\$?(\d{2,3})/)?.[1]
        ? `$${lastUserText.match(/\$?(\d{2,3})/)?.[1]} USD`
        : "Not explicitly bounded",
      size: lastUserText.match(/(?:size|مقاس)\s*(\d{2})/i)?.[1]
        ? `EU ${lastUserText.match(/(?:size|مقاس)\s*(\d{2})/i)?.[1]}`
        : "Standard catalogue sizes",
      activity: lastUserText.toLowerCase().includes("run")
        ? "Road Running"
        : lastUserText.toLowerCase().includes("gym")
        ? "Training & Gym"
        : lastUserText.toLowerCase().includes("trail")
        ? "Trail & Outdoor"
        : lastUserText.toLowerCase().includes("walk")
        ? "Walking & Daily Commute"
        : "Lifestyle & Versatile",
    },
    messages,
    averageAccuracy: avgAccuracy,
    averageHallucinationRisk: avgRisk,
  };

  inMemoryReportStore.set(token, report);
  return report;
}


export function createReport(
  messages: ChatMessageItem[],
  conversationId?: string
): StoredReport;
export function createReport(
  conversationId: string
): Promise<{
  success: boolean;
  token?: string;
  url?: string;
  averageAccuracy?: number;
  averageHallucinationRisk?: number;
  persistence?: "enabled" | "disabled";
  error?: string;
}>;
export function createReport(
  arg1: ChatMessageItem[] | string,
  arg2?: string
): StoredReport | Promise<{
  success: boolean;
  token?: string;
  url?: string;
  averageAccuracy?: number;
  averageHallucinationRisk?: number;
  persistence?: "enabled" | "disabled";
  error?: string;
}> {
  if (Array.isArray(arg1)) {
    return createInMemoryReport(arg1, arg2);
  }
  return repoCreateReport(arg1);
}


export async function getReportByToken(token: string): Promise<StoredReport | null> {

  const inMemory = inMemoryReportStore.get(token);
  if (inMemory) {
    if (inMemory.isRevoked) return null;
    return inMemory;
  }


  if (isSupabaseConfigured()) {
    return repoGetReportByToken(token);
  }

  return null;
}


export async function submitReportFeedback(
  token: string,
  rating: number,
  comment: string
): Promise<boolean> {
  if (rating < 1 || rating > 5) {
    return false;
  }


  const inMem = inMemoryReportStore.get(token);
  if (inMem) {
    inMem.feedback = {
      rating,
      comment,
      submittedAt: new Date().toLocaleString("en-US", { timeZone: "Asia/Beirut" }),
    };
    return true;
  }

  if (isSupabaseConfigured()) {
    const result = await repoSubmitFeedback({ token, rating, comment });
    return result.success;
  }

  return false;
}
