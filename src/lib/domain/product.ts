export const useGroups = [
  "road_running",
  "walking",
  "training_gym",
  "lifestyle_casual",
  "trail_outdoor",
  "court_basketball",
  "skate_retro",
] as const;

export type UseGroup = (typeof useGroups)[number];
export type ProductStatus = "draft" | "active" | "archived";
export type GenderFit = "men" | "women" | "unisex";
export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";
export type AttributeLevel = "low" | "medium" | "high" | "unknown";
export type AnkleProfile = "low" | "mid" | "high" | "unknown";
export type ToeShape = "round" | "almond" | "wide" | "unknown";

export interface ProductImage {
  id: string;
  productId: string;
  storagePath: string;
  publicUrl: string;
  sourcePageUrl: string;
  photographer: string;
  photographerProfileUrl: string | null;
  sourceLicense: "pexels" | "unsplash";
  retrievedAt: string;
  altText: string;
  focalPointX: number | null;
  focalPointY: number | null;
  isPrimary: boolean;
}

export interface ApprovedVisualAttributes {
  primaryColor: string;
  secondaryColors: string[];
  silhouette: string;
  apparentMaterials: string[];
  closureType: string;
  ankleProfile: AnkleProfile;
  styleTags: string[];
  ownerReviewed: boolean;
}

export interface Product {
  id: string;
  slug: string;
  sku: string;
  name: string;
  status: ProductStatus;
  useGroup: UseGroup;
  description: string;
  priceAmount: number;
  currency: "USD";
  genderFit: GenderFit;
  availableSizes: number[];
  primaryColor: string;
  secondaryColors: string[];
  upperMaterial: string;
  outsoleMaterial: string;
  closureType: string;
  ankleProfile: AnkleProfile;
  toeShape: ToeShape;
  weightGrams: number | null;
  cushioningLevel: AttributeLevel;
  supportLevel: AttributeLevel;
  flexibilityLevel: AttributeLevel;
  gripLevel: AttributeLevel;
  breathable: boolean | null;
  waterResistant: boolean | null;
  bestFor: string[];
  notRecommendedFor: string[];
  visualStyleTags: string[];
  stockStatus: StockStatus;
  images: ProductImage[];
  approvedVisualAttributes: ApprovedVisualAttributes | null;
  createdAt: string;
  updatedAt: string;
}
