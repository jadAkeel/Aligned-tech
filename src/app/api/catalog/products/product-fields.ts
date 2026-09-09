import { z } from "zod";
import { useGroups } from "@/lib/domain/product";

const text = z.string().trim().min(1).max(160);
const tags = z.array(text).max(25);
const level = z.enum(["low", "medium", "high", "unknown"]);

export const ProductFactsSchema = z.object({
  name: text,
  sku: z.string().trim().min(2).max(64).regex(/^[A-Za-z0-9_-]+$/),
  slug: z.string().trim().min(2).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().trim().max(1200),
  useGroup: z.enum(useGroups),
  priceAmount: z.number().positive().max(100000),
  genderFit: z.enum(["men", "women", "unisex"]),
  primaryColor: text,
  secondaryColors: tags,
  upperMaterial: text,
  outsoleMaterial: text,
  closureType: text,
  ankleProfile: z.enum(["low", "mid", "high", "unknown"]),
  toeShape: z.enum(["round", "almond", "wide", "unknown"]),
  weightGrams: z.number().positive().max(5000).nullable(),
  cushioningLevel: level,
  supportLevel: level,
  flexibilityLevel: level,
  gripLevel: level,
  breathable: z.boolean().nullable(),
  waterResistant: z.boolean().nullable(),
  bestFor: tags,
  notRecommendedFor: tags,
  visualStyleTags: tags,
}).strict();

