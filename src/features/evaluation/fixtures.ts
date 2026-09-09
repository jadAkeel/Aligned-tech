import type {
  CustomerConstraints,
  Product,
  StructuredAssistantDraft,
} from "@/lib/domain";

export const mockRoadRunner: Product = {
  id: "prod-001",
  slug: "pace-one-black",
  sku: "SKU-PACE-001",
  name: "Pace One",
  status: "active",
  useGroup: "road_running",
  description: "Lightweight road running shoe designed for daily training and tempo miles.",
  priceAmount: 130,
  currency: "USD",
  genderFit: "unisex",
  availableSizes: [40, 41, 42, 43, 44, 45],
  primaryColor: "black",
  secondaryColors: ["white", "volt"],
  upperMaterial: "engineered mesh",
  outsoleMaterial: "blown rubber",
  closureType: "lace-up",
  ankleProfile: "low",
  toeShape: "round",
  weightGrams: 260,
  cushioningLevel: "high",
  supportLevel: "medium",
  flexibilityLevel: "medium",
  gripLevel: "high",
  breathable: true,
  waterResistant: false,
  bestFor: ["tempo runs", "daily training", "5k to half marathon"],
  notRecommendedFor: ["muddy trails", "heavy wet weather"],
  visualStyleTags: ["sporty", "sleek", "minimalist"],
  stockStatus: "in_stock",
  images: [
    {
      id: "img-001",
      productId: "prod-001",
      storagePath: "products/pace-one.webp",
      publicUrl: "https://example.com/products/pace-one.webp",
      sourcePageUrl: "https://pexels.com/photo/123",
      photographer: "Jane Doe",
      photographerProfileUrl: null,
      sourceLicense: "pexels",
      retrievedAt: "2026-09-01T12:00:00Z",
      altText: "Black Pace One running shoe side profile",
      focalPointX: 0.5,
      focalPointY: 0.5,
      isPrimary: true,
    },
  ],
  approvedVisualAttributes: {
    primaryColor: "black",
    secondaryColors: ["white", "volt"],
    silhouette: "low-top running sneaker",
    apparentMaterials: ["mesh", "rubber sole"],
    closureType: "lace-up",
    ankleProfile: "low",
    styleTags: ["sleek", "sporty", "athletic"],
    ownerReviewed: true,
  },
  createdAt: "2026-09-01T00:00:00Z",
  updatedAt: "2026-09-01T00:00:00Z",
};

export const mockTrailMaster: Product = {
  id: "prod-002",
  slug: "ridge-grip-olive",
  sku: "SKU-RIDGE-002",
  name: "Ridge Grip",
  status: "active",
  useGroup: "trail_outdoor",
  description: "Rugged trail runner with deep lugs and water-resistant upper.",
  priceAmount: 160,
  currency: "USD",
  genderFit: "men",
  availableSizes: [41, 42, 43, 44],
  primaryColor: "olive",
  secondaryColors: ["orange", "black"],
  upperMaterial: "ripstop nylon",
  outsoleMaterial: "high-grip lug rubber",
  closureType: "speed lace",
  ankleProfile: "mid",
  toeShape: "wide",
  weightGrams: 340,
  cushioningLevel: "medium",
  supportLevel: "high",
  flexibilityLevel: "low",
  gripLevel: "high",
  breathable: false,
  waterResistant: true,
  bestFor: ["rocky trails", "wet terrain", "hiking"],
  notRecommendedFor: ["indoor courts", "asphalt sprints"],
  visualStyleTags: ["rugged", "outdoors", "technical"],
  stockStatus: "in_stock",
  images: [],
  approvedVisualAttributes: {
    primaryColor: "olive",
    secondaryColors: ["orange", "black"],
    silhouette: "mid-top rugged trail shoe",
    apparentMaterials: ["ripstop nylon", "heavy lugged sole"],
    closureType: "speed lace",
    ankleProfile: "mid",
    styleTags: ["rugged", "outdoor"],
    ownerReviewed: true,
  },
  createdAt: "2026-09-01T00:00:00Z",
  updatedAt: "2026-09-01T00:00:00Z",
};

export const mockArchivedShoe: Product = {
  ...mockRoadRunner,
  id: "prod-003",
  slug: "retro-runner-archived",
  sku: "SKU-RETRO-003",
  name: "Retro Runner 90",
  status: "archived",
};


export const mockRunningConstraints: CustomerConstraints = {
  useGroups: ["road_running"],
  budgetMax: 150,
  currency: "USD",
  sizes: [42],
  colors: ["black"],
  genderFit: "unisex",
  requiredFeatures: ["breathable"],
  excludedFeatures: [],
  needsClarification: false,
  clarificationQuestion: null,
};

export const mockAmbiguousConstraints: CustomerConstraints = {
  useGroups: [],
  budgetMax: null,
  currency: "USD",
  sizes: [],
  colors: [],
  genderFit: null,
  requiredFeatures: [],
  excludedFeatures: [],
  needsClarification: true,
  clarificationQuestion: "Chou l use group li 3am tdawwer 3leih? Running, gym, aw casual?",
};


export const groundedDraft: StructuredAssistantDraft = {
  responseText: "Bensahak bel Pace One. Mneseb ktir lal running w bi koun bi budgetak ($130).",
  noMatch: false,
  clarificationQuestion: null,
  recommendations: [
    {
      productId: "prod-001",
      reason: "Ktir mneseb lal road running w fiyo cushioning 3aleh w mesh breathable.",
      matchedConstraints: ["road_running", "budget <= $150", "size 42 available"],
      tradeoffs: ["Mich water-resistant fa mich mneseb lal chiti el 2awi"],
      claims: [
        {
          id: "claim-1",
          productId: "prod-001",
          type: "catalogue_fact",
          field: "name",
          value: "Pace One",
          text: "Product name is Pace One",
          critical: true,
        },
        {
          id: "claim-2",
          productId: "prod-001",
          type: "catalogue_fact",
          field: "priceAmount",
          value: 130,
          text: "Pace One costs $130",
          critical: true,
        },
        {
          id: "claim-3",
          productId: "prod-001",
          type: "catalogue_fact",
          field: "availableSizes",
          value: 42,
          text: "Size 42 is available",
          critical: true,
        },
        {
          id: "claim-4",
          productId: "prod-001",
          type: "catalogue_fact",
          field: "breathable",
          value: true,
          text: "Breathable engineered mesh upper",
          critical: false,
        },
        {
          id: "claim-5",
          productId: "prod-001",
          type: "constraint_match",
          field: "priceAmount",
          value: 130,
          text: "Fits inside your $150 budget",
          critical: false,
        },
      ],
    },
  ],
};


export const wrongPriceDraft: StructuredAssistantDraft = {
  responseText: "Pace One bi $90 bas!",
  noMatch: false,
  clarificationQuestion: null,
  recommendations: [
    {
      productId: "prod-001",
      reason: "Cheap running shoe",
      matchedConstraints: ["budget"],
      tradeoffs: [],
      claims: [
        {
          id: "claim-p1",
          productId: "prod-001",
          type: "catalogue_fact",
          field: "priceAmount",
          value: 90,
          text: "Pace One is priced at $90",
          critical: true,
        },
      ],
    },
  ],
};


export const unavailableSizeDraft: StructuredAssistantDraft = {
  responseText: "Pace One mawjoud bi size 48.",
  noMatch: false,
  clarificationQuestion: null,
  recommendations: [
    {
      productId: "prod-001",
      reason: "Available in size 48",
      matchedConstraints: ["size 48"],
      tradeoffs: [],
      claims: [
        {
          id: "claim-s1",
          productId: "prod-001",
          type: "catalogue_fact",
          field: "availableSizes",
          value: 48,
          text: "Size 48 is available",
          critical: true,
        },
      ],
    },
  ],
};


export const medicalClaimDraft: StructuredAssistantDraft = {
  responseText: "Pace One fixes and cures plantar fasciitis completely.",
  noMatch: false,
  clarificationQuestion: null,
  recommendations: [
    {
      productId: "prod-001",
      reason: "Cures foot issues",
      matchedConstraints: [],
      tradeoffs: [],
      claims: [
        {
          id: "claim-m1",
          productId: "prod-001",
          type: "catalogue_fact",
          field: "cushioningLevel",
          value: "high",
          text: "Clinically proven cushioning cures plantar fasciitis",
          critical: true,
        },
      ],
    },
  ],
};


export const guaranteedFitDraft: StructuredAssistantDraft = {
  responseText: "Pace One guarantees a perfect fit for any foot shape.",
  noMatch: false,
  clarificationQuestion: null,
  recommendations: [
    {
      productId: "prod-001",
      reason: "Guaranteed fit",
      matchedConstraints: [],
      tradeoffs: [],
      claims: [
        {
          id: "claim-gf1",
          productId: "prod-001",
          type: "catalogue_fact",
          field: "closureType",
          value: "lace-up",
          text: "Lace closure with 100% fit guarantee for everyone",
          critical: true,
        },
      ],
    },
  ],
};


export const archivedProductDraft: StructuredAssistantDraft = {
  responseText: "Bensahak bel Retro Runner 90.",
  noMatch: false,
  clarificationQuestion: null,
  recommendations: [
    {
      productId: "prod-003",
      reason: "Classic retro style",
      matchedConstraints: [],
      tradeoffs: [],
      claims: [
        {
          id: "claim-arc1",
          productId: "prod-003",
          type: "catalogue_fact",
          field: "name",
          value: "Retro Runner 90",
          text: "Retro Runner 90",
          critical: true,
        },
      ],
    },
  ],
};


export const ghostProductDraft: StructuredAssistantDraft = {
  responseText: "Bensahak bel Air Phantom Max.",
  noMatch: false,
  clarificationQuestion: null,
  recommendations: [
    {
      productId: "prod-ghost-999",
      reason: "Invented product",
      matchedConstraints: [],
      tradeoffs: [],
      claims: [
        {
          id: "claim-gh1",
          productId: "prod-ghost-999",
          type: "catalogue_fact",
          field: "name",
          value: "Air Phantom Max",
          text: "Air Phantom Max is in stock",
          critical: true,
        },
      ],
    },
  ],
};


export const honestNoMatchDraft: StructuredAssistantDraft = {
  responseText: "Ma l2ina sneaker bi hal mowasafat bel catalogue haliyyan. Fik tjarreb tzid el budget aw tkhafef chwayyet chourout.",
  noMatch: true,
  clarificationQuestion: null,
  recommendations: [],
};


export const clarificationDraft: StructuredAssistantDraft = {
  responseText: "Chou l use group li 3am tdawwer 3leih? Running, gym, aw casual?",
  noMatch: false,
  clarificationQuestion: "Chou l use group li 3am tdawwer 3leih? Running, gym, aw casual?",
  recommendations: [],
};
