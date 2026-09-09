import type { Product } from "@/lib/domain/product";
import type { MessageEvaluation } from "@/lib/domain/evaluation";

export interface ExamplePrompt {
  id: string;
  category: string;
  langLabel: string;
  promptText: string;
  description: string;
}

export interface ChatMessageItem {
  id: string;
  sender: "customer" | "assistant";
  timestamp: string;
  text: string;
  scriptDir?: "ltr" | "rtl" | "auto";
  recommendedProducts?: Product[];
  whyThisFits?: string;
  tradeoffs?: string[];
  verifiedClaims?: {
    field: string;
    claimText: string;
    verdict: "supported" | "contradicted" | "unsupported";
  }[];
  evaluation?: MessageEvaluation;
  refinements?: string[];
  isNoMatch?: boolean;
}

export const EXAMPLE_PROMPTS: ExamplePrompt[] = [
  {
    id: "run-10k",
    category: "Road Running",
    langLabel: "Lebanese Arabizi",
    promptText: "Baddi running shoe light w supportive for 10k, size 42, budget around $130",
    description: "10k training with weight, budget, and EU 42 constraints",
  },
  {
    id: "walk-city",
    category: "Walking",
    langLabel: "Lebanese Arabizi",
    promptText: "3am dawwer 3ala shoe lal mashy all day bel city, comfortable w breathable",
    description: "All-day Beirut walking with breathability",
  },
  {
    id: "gym-squats",
    category: "Training/Gym",
    langLabel: "Lebanese Arabizi",
    promptText: "Baddi flat sole gym sneaker lal squats w deadlifts, ma ykoun high cushion",
    description: "Low-cushion, flat stability platform for heavy barbell lifts",
  },
  {
    id: "lifestyle-budget",
    category: "Lifestyle",
    langLabel: "Lebanese Arabizi",
    promptText: "A7san lifestyle low-top white sneaker ta7t el $100 size 43",
    description: "Under-$100 clean white silhouette with size 43 filter",
  },
  {
    id: "trail-chouf",
    category: "Trail/Outdoor",
    langLabel: "Lebanese Arabizi",
    promptText: "Shoe lal hiking bi Chouf trails, waterproof aw high grip, size 44",
    description: "Rocky mountain trail traction with water resistance",
  },
  {
    id: "court-ankle",
    category: "Court/Basketball",
    langLabel: "English",
    promptText: "Basketball shoe with solid ankle support for indoor/outdoor courts",
    description: "Ankle collar containment and multi-surface court grip",
  },
  {
    id: "arabic-script",
    category: "Walking / Arabic",
    langLabel: "Arabic Script",
    promptText: "بدي حذاء مريح للمشي اليومي مقاس 41 وبسعر معقول",
    description: "Arabic script query for daily walking in size 41",
  },
  {
    id: "no-match-test",
    category: "No-Match Adversarial",
    langLabel: "Adversarial Check",
    promptText: "Baddi carbon plate marathon racer for size 34 under $45",
    description: "Adversarial prompt: tests honest out-of-bounds rejection",
  },
];


export const INITIAL_CONVERSATION: ChatMessageItem[] = [
  {
    id: "msg_init_assistant",
    sender: "assistant",
    timestamp: "",
    text: "Ahla! La shu baddak el sneakers?",
    scriptDir: "ltr",
  },
];
