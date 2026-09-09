import type { ChatMessageItem } from "@/features/chat/components/chat-data";

export interface DashboardConversation {
  id: string;
  sessionId: string;
  title: string;
  customerLanguage: "arabizi" | "arabic" | "english" | "mixed";
  status: "completed" | "active" | "archived" | "flagged";
  createdAt: string;
  messageCount: number;
  averageAccuracy: number;
  averageHallucinationRisk: number;
  flagCount: number;
  messages: ChatMessageItem[];
}

export interface DashboardOverviewMetrics {
  conversationCount: number;
  scoredConversationCount: number;
  averageAccuracy: number | null;
  averageHallucinationRisk: number | null;
  flaggedAnswerCount: number;
  activeProductCount: number;
}

export interface AssistantSettings {
  id: string;
  name: string;
  systemPrompt: string;
  greeting: string;
  storeInformation: {
    delivery: string;
    returns: string;
    openingHours: string;
    promotions: string;
  };
  modelName: string;
  temperature: number;
  maxOutputTokens: number;
  personalityTraits: {
    dialectFormality: "casual_beirut" | "standard_lebanese" | "formal";
    englishSneakerTerms: boolean;
    groundingEnforcement: "strict_zero_tolerance" | "balanced";
    conciseness: "high" | "medium";
  };
  isActive: boolean;
  updatedAt: string;
  isPromptRedacted?: boolean;
}

export const INITIAL_ASSISTANT_SETTINGS: AssistantSettings = {
  id: "asst_set_default",
  name: "Lebanese Boutique Concierge",


  systemPrompt: "[PROTECTED - Owner sign-in required]",
  greeting: "Ahla! La shu baddak el sneakers?",
  storeInformation: {
    delivery: "",
    returns: "",
    openingHours: "",
    promotions: "",
  },
  modelName: "gemini-3.5-flash",
  temperature: 0.2,
  maxOutputTokens: 1024,
  personalityTraits: {
    dialectFormality: "casual_beirut",
    englishSneakerTerms: true,
    groundingEnforcement: "strict_zero_tolerance",
    conciseness: "high",
  },
  isActive: true,
  updatedAt: "",
};
