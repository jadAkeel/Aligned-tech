import type { DashboardConversation } from "./dashboard-data";
import type { UseGroup } from "@/lib/domain";

const USE_GROUP_LABELS: Record<UseGroup, string> = {
  road_running: "Road & Tempo Running",
  walking: "Daily Commute & Lifestyle Walking",
  training_gym: "Gym, Cross-Training & Lifting",
  lifestyle_casual: "Lifestyle & Casual",
  trail_outdoor: "Trail & Outdoor",
  court_basketball: "Court & Basketball",
  skate_retro: "Skate & Retro",
};

export interface ShopperIntentMetric {
  useGroup: UseGroup;
  label: string;
  sessionCount: number;
  percentage: number;
}

export function calculatePopularShopperIntents(
  conversations: DashboardConversation[]
): ShopperIntentMetric[] {
  if (conversations.length === 0) return [];

  const counts = new Map<UseGroup, number>();
  for (const conversation of conversations) {
    const sessionGroups = new Set(
      conversation.messages.flatMap((message) =>
        message.recommendedProducts?.map((product) => product.useGroup) || []
      )
    );
    for (const useGroup of sessionGroups) {
      counts.set(useGroup, (counts.get(useGroup) || 0) + 1);
    }
  }

  return Array.from(counts, ([useGroup, sessionCount]) => ({
    useGroup,
    label: USE_GROUP_LABELS[useGroup],
    sessionCount,
    percentage: Math.round((sessionCount / conversations.length) * 100),
  }))
    .sort((left, right) => right.sessionCount - left.sessionCount || left.label.localeCompare(right.label))
    .slice(0, 3);
}
