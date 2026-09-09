import { CATALOGUE_PRODUCTS } from "@/features/catalog/components/catalog-data";
import { ThinkingLevel } from "@google/genai";
import { evaluateAssistantDraft, type EvaluationResult } from "@/features/evaluation";
import type {
  CustomerConstraints,
  Product,
  RecommendationClaim,
  ProductRecommendation,
  SafetyVerdict,
  StructuredAssistantDraft,
} from "@/lib/domain";
import { validateStructuredAssistantDraft } from "@/lib/validation";
import {
  classifyGeminiFailure,
  getGeminiCircuitFailure,
  getGeminiClient,
  isGeminiConfigured,
  isRetryableGeminiFailure,
  noteGeminiFailure,
  type GeminiFailureCode,
} from "../gemini/client";
import { buildRecommendationPrompt, buildSystemInstruction } from "../gemini/prompts";
import {
  attachAuditedClaims,
} from "../gemini/prose-audit";
import { parseGeminiJson, withTimeout } from "../gemini/structured-output";
export { parseGeminiJson } from "../gemini/structured-output";
import {
  DEFAULT_RUNTIME_ASSISTANT_SETTINGS,
  type RuntimeAssistantSettings,
} from "../persistence/assistant-settings-repository";
import {
  extractCustomerConstraints,
  filterAndRankCandidates,
  classifyConversationIntent,
  finalizeRequiredProfile,
  isExplicitNewSearchRequest,
  mergeCustomerConstraints,
} from "./candidate-retriever";
import { interpretSemanticIntent, semanticEvidenceMatches } from "./semantic-intent";

export interface PipelineExecutionResult {
  draft: StructuredAssistantDraft;
  evaluation: EvaluationResult;
  recommendedProducts: Product[];
  constraints: CustomerConstraints;
  candidates: Product[];
  latencyMs: number;
  tokenCount: number;
  isFallback: boolean;
  generationError?: string | null;
  generationErrorCode?: GeminiFailureCode | null;
  understandingErrorCode?: GeminiFailureCode | null;
  suggestedReplies?: string[];
  responseKind: "recommendation" | "clarification" | "no_match" | "out_of_scope";
}

const GEMINI_REQUEST_TIMEOUT_MS = 20_000;

function buildStoreInformationReply(
  input: string,
  settings: RuntimeAssistantSettings
): string {
  const normalized = input.toLowerCase();
  const entry = /discount|sale|promo|offer|7esum|7som|hasoum|khasem|tanzilat|خصم|حسومات|عروض|تنزيلات/i.test(normalized)
    ? { label: "offers", value: settings.storeInformation.promotions }
    : /delivery|deliver|shipping|tawsil|tawseel|توصيل|شحن/i.test(normalized)
      ? { label: "delivery", value: settings.storeInformation.delivery }
      : /return|refund|exchange|traji3|tabdil|إرجاع|ارجاع|استبدال/i.test(normalized)
        ? { label: "returns w exchange", value: settings.storeInformation.returns }
        : { label: "opening hours", value: settings.storeInformation.openingHours };

  return entry.value
    ? `Hayde el ma3loume el m2akkade 3anna 3an ${entry.label}: ${entry.value}`
    : `Ma 3ende ma3loume m2akkade 3an ${entry.label} hala2, w ma baddi khammen. Baddak se3dak bi shi tene?`;
}

export async function callWithBoundedRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 1,
  backoffMs = 1000,
  shouldRetry: (error: unknown) => boolean = () => true
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries && shouldRetry(err)) {
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
      } else {
        break;
      }
    }
  }
  throw lastErr;
}

interface ProductQuestionFacets {
  fit: boolean;
  materials: boolean;
  price: boolean;
  sizes: boolean;
  cushioning: boolean;
  support: boolean;
  grip: boolean;
  weight: boolean;
  weather: boolean;
  tradeoffs: boolean;
}

function detectProductQuestionFacets(input: string): ProductQuestionFacets {
  return {
    fit: /\bfit\b|كيف\s*(?:بيجي|بيطلع)|قياس(?:ه|و)|مقاس(?:ه|و)/i.test(input),
    materials: /\b(?:material|materials|upper|outsole)\b|الماد[هة]|الخامة|مصنوع/i.test(input),
    price: /\b(?:price|cost|se3r|addeh)\b|السعر|قديش/i.test(input),
    sizes: /\b(?:size|sizes|pointure|eu)\b|المقاس|المقاسات|القياس|القياسات/i.test(input),
    cushioning: /\b(?:cushion|cushioning|soft|firm)\b|التبطين|طري|قاسي/i.test(input),
    support: /\b(?:support|stability|stable)\b|الدعم|الثبات/i.test(input),
    grip: /\b(?:grip|traction)\b|التماسك|بيزحلق/i.test(input),
    weight: /\b(?:weight|heavy|lightweight)\b|الوزن|تقيل|خفيف/i.test(input),
    weather: /\b(?:waterproof|water.resistant|rain|weather|breathable)\b|المي|المطر|التهويه/i.test(input),
    tradeoffs: /\b(?:tradeoffs?|trade-offs?|limitations?|cons?)\b|السلبيات|العيوب|مش\s+مناسب/i.test(input),
  };
}

function isProductFactQuestion(input: string): boolean {
  return Object.values(detectProductQuestionFacets(input)).some(Boolean);
}

function buildDeterministicDraft(
  candidates: Product[],
  constraints: CustomerConstraints,
  catalogue: Product[] = CATALOGUE_PRODUCTS,
  userMessage = "",
): StructuredAssistantDraft {
  const deterministicVerdict: SafetyVerdict = {
    status: "safe",
    isSafe: true,
    reasonCodes: ["SAFE"],
    reasons: ["Deterministic draft generated from verified catalogue candidates."],
  };

  if (candidates.length === 0) {
    const guidance = buildNoMatchGuidance(catalogue, constraints);
    return {
      responseText: guidance.responseText,
      recommendations: [],
      noMatch: true,
      clarificationQuestion: null,
      safetyVerdict: deterministicVerdict,
    };
  }

  const primary = candidates[0];
  const secondary = candidates.length > 1 ? candidates[1] : null;
  const primaryUse = formatUseGroupLabel(primary.useGroup);
  const questionFacets = detectProductQuestionFacets(userMessage);
  const formatTradeoffs = (product: Product): string[] => {
    const catalogueTradeoffs = product.notRecommendedFor.map((use) =>
      `Mesh mnasib lal ${use.toLowerCase()}`,
    );
    return catalogueTradeoffs.length > 0
      ? catalogueTradeoffs
      : ["El fit el nehe2e lezim yentajarab abel el shira"];
  };
  const buildLimitationsClaim = (product: Product): RecommendationClaim => ({
    id: `cl_${product.id}_limitations`,
    productId: product.id,
    type: "catalogue_fact",
    field: "notRecommendedFor",
    value: product.notRecommendedFor,
    text: `Not recommended for ${product.notRecommendedFor.join(", ")}`,
    critical: false,
  });
  const buildDetailClaims = (product: Product): RecommendationClaim[] => [
    {
      id: `cl_${product.id}_upper`,
      productId: product.id,
      type: "catalogue_fact",
      field: "upperMaterial",
      value: product.upperMaterial,
      text: `Upper material is ${product.upperMaterial}`,
      critical: false,
    },
    {
      id: `cl_${product.id}_outsole`,
      productId: product.id,
      type: "catalogue_fact",
      field: "outsoleMaterial",
      value: product.outsoleMaterial,
      text: `Outsole material is ${product.outsoleMaterial}`,
      critical: false,
    },
    ...(product.weightGrams === null ? [] : [{
      id: `cl_${product.id}_weight`,
      productId: product.id,
      type: "catalogue_fact" as const,
      field: "weightGrams" as const,
      value: product.weightGrams,
      text: `Weight is ${product.weightGrams}g`,
      critical: false,
    }]),
    {
      id: `cl_${product.id}_grip`,
      productId: product.id,
      type: "catalogue_fact",
      field: "gripLevel",
      value: product.gripLevel,
      text: `Grip level is ${product.gripLevel}`,
      critical: false,
    },
    ...(product.waterResistant === null ? [] : [{
      id: `cl_${product.id}_water`,
      productId: product.id,
      type: "catalogue_fact" as const,
      field: "waterResistant" as const,
      value: product.waterResistant,
      text: `Water resistance is ${product.waterResistant}`,
      critical: true,
    }]),
    ...(product.breathable === null ? [] : [{
      id: `cl_${product.id}_breathable`,
      productId: product.id,
      type: "catalogue_fact" as const,
      field: "breathable" as const,
      value: product.breathable,
      text: `Breathability is ${product.breathable}`,
      critical: false,
    }]),
  ];

  const recommendations: ProductRecommendation[] = [
    {
      productId: primary.id,
      reason: `Mnasab lal ${primaryUse}: ${primary.cushioningLevel} cushioning ma3 ${primary.supportLevel} support.`,
      matchedConstraints: [
        `Price: $${primary.priceAmount} USD`,
        `Available in sizes: EU ${primary.availableSizes.join(", ")}`,
        `Cushioning: ${primary.cushioningLevel}`,
        `Support: ${primary.supportLevel}`,
      ],
      tradeoffs: formatTradeoffs(primary),
      claims: [
        {
          id: `cl_${primary.id}_price`,
          productId: primary.id,
          type: "catalogue_fact",
          field: "priceAmount",
          value: primary.priceAmount,
          text: `The exact price is $${primary.priceAmount} USD`,
          critical: true,
        },
        {
          id: `cl_${primary.id}_sizes`,
          productId: primary.id,
          type: "catalogue_fact",
          field: "availableSizes",
          value: primary.availableSizes,
          text: `Available EU sizes are ${primary.availableSizes.join(", ")}`,
          critical: true,
        },
        {
          id: `cl_${primary.id}_use`,
          productId: primary.id,
          type: "catalogue_fact",
          field: "useGroup",
          value: primary.useGroup,
          text: `Use group is ${primary.useGroup}`,
          critical: true,
        },
        {
          id: `cl_${primary.id}_cushion`,
          productId: primary.id,
          type: "catalogue_fact",
          field: "cushioningLevel",
          value: primary.cushioningLevel,
          text: `Cushioning level is rated ${primary.cushioningLevel}`,
          critical: false,
        },
        {
          id: `cl_${primary.id}_support`,
          productId: primary.id,
          type: "catalogue_fact",
          field: "supportLevel",
          value: primary.supportLevel,
          text: `Support level is rated ${primary.supportLevel}`,
          critical: false,
        },
        buildLimitationsClaim(primary),
        ...buildDetailClaims(primary),
      ],
    },
  ];

  const requestedSizeText = constraints.sizes.length > 0
    ? ` El EU ${constraints.sizes.join(" aw ")} mawjoud.`
    : "";
  let arabiziText = `Bensahak b-${primary.name} lal ${primaryUse}. ` +
    `Se3ro $${primary.priceAmount} USD, w 3ando ${primary.cushioningLevel} cushioning ma3 ${primary.supportLevel} support.${requestedSizeText}`;
  if (constraints.mentionedProductIds?.length && isProductFactQuestion(userMessage)) {
    const facts: string[] = [];
    if (questionFacets.fit) {
      facts.push(`B-khasous el fit taba3 ${primary.name}, ma 3anna fit guidance m2akkade la hal model; size availability mesh fit guarantee.`);
    }
    if (questionFacets.materials) {
      facts.push(`El upper material howwe ${primary.upperMaterial}, w el outsole ${primary.outsoleMaterial}.`);
    }
    if (questionFacets.price) facts.push(`Se3ro $${primary.priceAmount} USD.`);
    if (questionFacets.sizes) {
      facts.push(constraints.sizes.length > 0
        ? `El EU ${constraints.sizes.join(" aw ")} mawjoud.`
        : `El sizes el mawjoude: EU ${primary.availableSizes.join(", ")}.`);
    }
    if (questionFacets.cushioning) facts.push(`El cushioning taba3o ${primary.cushioningLevel}.`);
    if (questionFacets.support) facts.push(`El support taba3o ${primary.supportLevel}.`);
    if (questionFacets.grip) facts.push(`El grip taba3o ${primary.gripLevel}.`);
    if (questionFacets.weight && primary.weightGrams !== null) facts.push(`Wazno ${primary.weightGrams}g.`);
    if (questionFacets.weather) {
      const water = primary.waterResistant === null
        ? "water resistance mesh msajjale"
        : primary.waterResistant ? "water-resistant" : "mesh water-resistant";
      const breathable = primary.breathable === null
        ? "breathability mesh msajjale"
        : primary.breathable ? "breathable" : "mesh breathable";
      facts.push(`Howwe ${water} w ${breathable}.`);
    }
    if (questionFacets.tradeoffs) {
      facts.push(`El tradeoffs: ${formatTradeoffs(primary).join("; ")}.`);
    }
    if (facts.length > 0) arabiziText = facts.join(" ");
  }

  if (secondary) {
    recommendations.push({
      productId: secondary.id,
      reason: `${secondary.name} option tene lal ${formatUseGroupLabel(secondary.useGroup)}, se3ro $${secondary.priceAmount} USD.`,
      matchedConstraints: [
        `Price: $${secondary.priceAmount} USD`,
        `Available in sizes: EU ${secondary.availableSizes.join(", ")}`,
        `Cushioning: ${secondary.cushioningLevel}`,
        `Support: ${secondary.supportLevel}`,
      ],
      tradeoffs: formatTradeoffs(secondary),
      claims: [
        {
          id: `cl_${secondary.id}_price`,
          productId: secondary.id,
          type: "catalogue_fact",
          field: "priceAmount",
          value: secondary.priceAmount,
          text: `The alternative model price is $${secondary.priceAmount} USD`,
          critical: true,
        },
        {
          id: `cl_${secondary.id}_sizes`,
          productId: secondary.id,
          type: "catalogue_fact",
          field: "availableSizes",
          value: secondary.availableSizes,
          text: `Available EU sizes are ${secondary.availableSizes.join(", ")}`,
          critical: true,
        },
        {
          id: `cl_${secondary.id}_use`,
          productId: secondary.id,
          type: "catalogue_fact",
          field: "useGroup",
          value: secondary.useGroup,
          text: `Use group is ${secondary.useGroup}`,
          critical: true,
        },
        {
          id: `cl_${secondary.id}_cushion`,
          productId: secondary.id,
          type: "catalogue_fact",
          field: "cushioningLevel",
          value: secondary.cushioningLevel,
          text: `Cushioning level is rated ${secondary.cushioningLevel}`,
          critical: false,
        },
        {
          id: `cl_${secondary.id}_support`,
          productId: secondary.id,
          type: "catalogue_fact",
          field: "supportLevel",
          value: secondary.supportLevel,
          text: `Support level is rated ${secondary.supportLevel}`,
          critical: false,
        },
        buildLimitationsClaim(secondary),
        ...buildDetailClaims(secondary),
      ],
    });

    arabiziText += ` Fi option tene kamen: ${secondary.name}, se3ro $${secondary.priceAmount} USD.`;
  }

  if (
    (constraints.isComparison || (constraints.mentionedProductIds && constraints.mentionedProductIds.length >= 2)) &&
    secondary
  ) {
    const compText =
      `El far2 ben ${primary.name} w ${secondary.name}: ` +
      `${primary.name} se3ro $${primary.priceAmount} USD, cushioning taba3o ${primary.cushioningLevel} w support ${primary.supportLevel}. ` +
      `${secondary.name} se3ro $${secondary.priceAmount} USD, cushioning taba3o ${secondary.cushioningLevel} w support ${secondary.supportLevel}. ` +
      `Bra2ye ${primary.name} a2rab la talab li 3taitne, bas el fit el nehe2e lezim yentajarab.`;

    return {
      responseText: compText,
      recommendations,
      noMatch: false,
      clarificationQuestion: null,
      safetyVerdict: deterministicVerdict,
    };
  }

  return {
    responseText: arabiziText,
    recommendations,
    noMatch: false,
    clarificationQuestion: null,
    safetyVerdict: deterministicVerdict,
  };
}

interface NoMatchGuidance {
  responseText: string;
  suggestedReplies: string[];
}

function formatUseGroupLabel(useGroup: string): string {
  const labels: Record<string, string> = {
    road_running: "running",
    walking: "mashy",
    training_gym: "gym",
    lifestyle_casual: "lifestyle",
    trail_outdoor: "trail",
    court_basketball: "basketball",
    skate_retro: "skate",
  };
  return labels[useGroup] ?? useGroup.replace(/_/g, " ");
}

function formatRequestedUse(constraints: CustomerConstraints): string {
  return constraints.useGroups.length === 1
    ? formatUseGroupLabel(constraints.useGroups[0])
    : "hal este3mel";
}

function buildNoMatchGuidance(
  catalogue: Product[],
  constraints: CustomerConstraints,
): NoMatchGuidance {
  const size = constraints.sizes.length === 1 ? constraints.sizes[0] : null;
  const use = formatRequestedUse(constraints);

  if (constraints.budgetMax !== null) {
    const withoutBudget = filterAndRankCandidates(catalogue, {
      ...constraints,
      budgetMax: null,
      budgetPreferenceProvided: true,
    });
    const closestByPrice = withoutBudget
      .filter((product) => product.priceAmount > constraints.budgetMax!)
      .sort((a, b) => a.priceAmount - b.priceAmount)[0];

    if (closestByPrice) {
      const sizeText = size === null ? "" : ` b-size EU ${size}`;
      return {
        responseText:
          `3anna ${closestByPrice.name} lal ${use}${sizeText}, bas se3ro $${closestByPrice.priceAmount} w budgetak $${constraints.budgetMax}. ` +
          `A2rab 7al iza fik t3alle el budget la $${closestByPrice.priceAmount}. Baddak 3addellak el budget la $${closestByPrice.priceAmount}?`,
        suggestedReplies: [`Budget $${closestByPrice.priceAmount}`, "Nballish men jdid"],
      };
    }
  }

  if (size !== null) {
    const withoutSize = filterAndRankCandidates(catalogue, {
      ...constraints,
      sizes: [],
    });
    if (withoutSize.length > 0) {
      return {
        responseText:
          `3anna options lal ${use} bi budgetak, bas size EU ${size} mesh available fiyon hala2. ` +
          "Ma baddi 2tar7 3leik size ghalat. Baddak nballish men jdid?",
        suggestedReplies: ["Nballish men jdid"],
      };
    }
  }

  const withoutExtraPreferences = filterAndRankCandidates(catalogue, {
    ...constraints,
    colors: [],
    requiredFeatures: [],
    excludedFeatures: [],
  });
  if (withoutExtraPreferences.length > 0) {
    const closest = withoutExtraPreferences[0];
    return {
      responseText:
        `3anna ${closest.name} lal ${use}${size === null ? "" : ` b-size EU ${size}`}, ` +
        `bas ma bi-lebbe kel el color/features yalli talabeton. Baddak khafef hal preferences w farjik yeh?`,
      suggestedReplies: ["Bala hal preferences", "Nballish men jdid"],
    };
  }

  return {
    responseText:
      `3anna sneakers, bas ma fi option btijma3 hal talab kello hala2. ` +
      "Baddak nballish men jdid w nkhalle ahamm shi 3endak howwe el use?",
    suggestedReplies: ["Nballish men jdid"],
  };
}


export async function executeRecommendationPipeline(
  userMessage: string,
  catalogue: Product[] = CATALOGUE_PRODUCTS,
  settings: RuntimeAssistantSettings = DEFAULT_RUNTIME_ASSISTANT_SETTINGS,
  context?: {
    constraints: CustomerConstraints | null;
    previousRecommendationPrice: number | null;
    previousRecommendationProductIds?: string[];
    recentMessages?: Array<{ role: "user" | "assistant"; content: string }>;
  }
): Promise<PipelineExecutionResult> {
  const startTime = Date.now();
  const requestDeadline = startTime + 45_000;

  const remainingProviderTime = (): number => {
    const remaining = requestDeadline - Date.now();
    if (remaining < 250) {
      throw new Error("Gemini request deadline exceeded");
    }
    return Math.min(GEMINI_REQUEST_TIMEOUT_MS, remaining);
  };


  let conversationIntent = classifyConversationIntent(userMessage);
  let currentConstraints = extractCustomerConstraints(userMessage, catalogue);
  let semanticTokenCount = 0;
  let semanticFallback = false;
  let understandingErrorCode: GeminiFailureCode | null = null;
  const isCurrentSemanticEvidence = (evidence: string | null): boolean =>
    evidence !== null && semanticEvidenceMatches(userMessage, evidence);
  const currentHasOnlyProfileSlots = currentConstraints.useGroups.length === 0 && (
    currentConstraints.sizes.length > 0 ||
    currentConstraints.genderPreferenceProvided ||
    currentConstraints.budgetPreferenceProvided
  );
  const contextHasUse = Boolean(context?.constraints?.useGroups.length);
  const contextHasProduct = Boolean(context?.constraints?.mentionedProductIds?.length);
  const explicitNewSearch = isExplicitNewSearchRequest(userMessage);
  const hasResolvedProfile = currentConstraints.useGroups.length > 0 &&
    currentConstraints.sizes.length > 0 &&
    currentConstraints.genderPreferenceProvided &&
    currentConstraints.budgetPreferenceProvided;
  const hasDescriptiveCurrentRequest = userMessage.trim().split(/\s+/).length >= 6;
  const hasRecentCustomerContext = Boolean(
    context?.recentMessages?.some((message) => message.role === "user"),
  );
  const mayResolveEarlierProfileEvidence = Boolean(
    currentHasOnlyProfileSlots && hasRecentCustomerContext,
  );
  const isProfileSemanticEvidence = (evidence: string | null): boolean =>
    isCurrentSemanticEvidence(evidence) || (
      mayResolveEarlierProfileEvidence &&
      evidence !== null &&
      context?.recentMessages?.some(
        (message) => message.role === "user" && semanticEvidenceMatches(message.content, evidence),
      ) === true
    );
  const isShortNumericReply = /^\s*(?:asdi|ya3ne|قصدي)?\s*\$?\s*[0-9٠-٩]+\s*$/i.test(userMessage);
  const needsSemanticForUseMeaning = currentConstraints.useGroups.length === 0 &&
    (!contextHasUse || (!currentHasOnlyProfileSlots && !isShortNumericReply));
  const needsSemanticForProfileMeaning = !hasResolvedProfile && (
    (currentConstraints.useGroups.length > 0 && (
      currentConstraints.sizes.length > 0 ||
      currentConstraints.genderPreferenceProvided ||
      currentConstraints.budgetPreferenceProvided ||
      hasDescriptiveCurrentRequest
    )) ||
    (contextHasUse && currentHasOnlyProfileSlots && hasRecentCustomerContext)
  );
  const needsSemanticForProductScope = contextHasProduct &&
    !currentHasOnlyProfileSlots &&
    !explicitNewSearch &&
    !isProductFactQuestion(userMessage) &&
    currentConstraints.useGroups.length === 0;
  const needsSemanticUnderstanding = conversationIntent === "catalogue" &&
    !currentConstraints.mentionedProductIds?.length &&
    (needsSemanticForUseMeaning || needsSemanticForProfileMeaning || needsSemanticForProductScope);
  let semanticStartsNewSearch = false;
  let semanticProductScopeResolved = !needsSemanticForProductScope;
  if (needsSemanticUnderstanding) {
    const semantic = await interpretSemanticIntent(
      userMessage,
      settings,
      context?.recentMessages,
    );
    semanticTokenCount = semantic.tokenCount;
    understandingErrorCode = semantic.errorCode;
    semanticFallback = semantic.status === "unavailable" || semantic.status === "invalid";
    currentConstraints = {
      ...currentConstraints,
      understanding: {
        deterministicFields: currentConstraints.understanding?.deterministicFields ?? [],
        semanticFields: [],
        semanticStatus: semantic.status,
      },
    };
    if (semantic.status === "applied" && semantic.data) {
      const semanticFields: string[] = [];
      if (
        (semantic.data.intent === "unsupported_footwear" || semantic.data.intent === "off_topic") &&
        semantic.data.confidence === "high" &&
        !semantic.data.ambiguous &&
        isCurrentSemanticEvidence(semantic.data.intentEvidence)
      ) {
        conversationIntent = semantic.data.intent;
      }
      if (
        semantic.data.intent === "catalogue" &&
        semantic.data.requestMode === "new_search" &&
        semantic.data.requestModeConfidence === "high" &&
        !semantic.data.requestModeAmbiguous &&
        isCurrentSemanticEvidence(semantic.data.requestModeEvidence)
      ) {
        semanticStartsNewSearch = true;
        semanticProductScopeResolved = true;
        semanticFields.push("requestMode");
      }
      if (
        semantic.data.intent === "catalogue" &&
        semantic.data.requestMode === "product_follow_up" &&
        semantic.data.requestModeConfidence === "high" &&
        !semantic.data.requestModeAmbiguous &&
        isCurrentSemanticEvidence(semantic.data.requestModeEvidence)
      ) {
        semanticProductScopeResolved = true;
        semanticFields.push("requestMode");
      }
      if (
        semantic.data.intent === "catalogue" &&
        semantic.data.useGroup &&
        semantic.data.useConfidence === "high" &&
        !semantic.data.useAmbiguous &&
        isCurrentSemanticEvidence(semantic.data.useEvidence) &&
        !currentConstraints.excludedUseGroups?.includes(semantic.data.useGroup)
      ) {
        currentConstraints.useGroups = [semantic.data.useGroup];
        semanticFields.push("useGroups");
      }
      if (
        semantic.data.intent === "catalogue" &&
        semantic.data.size !== null &&
        semantic.data.sizeConfidence === "high" &&
        !semantic.data.sizeAmbiguous &&
        currentConstraints.sizes.length === 0 &&
        isProfileSemanticEvidence(semantic.data.sizeEvidence)
      ) {
        currentConstraints.sizes = [semantic.data.size];
        semanticFields.push("sizes");
      }
      if (
        semantic.data.intent === "catalogue" &&
        semantic.data.collectionPreference &&
        semantic.data.collectionConfidence === "high" &&
        !semantic.data.collectionAmbiguous &&
        !currentConstraints.genderPreferenceProvided &&
        !currentConstraints.genderPreferenceConflicted &&
        (!context?.constraints?.genderPreferenceProvided ||
          isCurrentSemanticEvidence(semantic.data.collectionEvidence)) &&
        isProfileSemanticEvidence(semantic.data.collectionEvidence)
      ) {
        currentConstraints.genderFit = semantic.data.collectionPreference === "no_preference"
          ? null
          : semantic.data.collectionPreference;
        currentConstraints.genderPreferenceProvided = true;
        semanticFields.push("genderPreference");
      }
      if (
        semantic.data.intent === "catalogue" &&
        semantic.data.budgetPreference === "no_fixed_budget" &&
        semantic.data.budgetConfidence === "high" &&
        !semantic.data.budgetAmbiguous &&
        !currentConstraints.budgetPreferenceProvided &&
        isProfileSemanticEvidence(semantic.data.budgetEvidence)
      ) {
        currentConstraints.budgetMax = null;
        currentConstraints.budgetPreferenceProvided = true;
        semanticFields.push("budgetPreference");
      }
      if (
        semantic.data.intent === "catalogue" &&
        semantic.data.budgetMax !== null &&
        semantic.data.budgetAmountConfidence === "high" &&
        !semantic.data.budgetAmountAmbiguous &&
        !currentConstraints.budgetPreferenceProvided &&
        isProfileSemanticEvidence(semantic.data.budgetAmountEvidence)
      ) {
        currentConstraints.budgetMax = semantic.data.budgetMax;
        currentConstraints.budgetPreferenceProvided = true;
        semanticFields.push("budgetMax");
      }
      currentConstraints = finalizeRequiredProfile({
        ...currentConstraints,
        understanding: {
          deterministicFields: currentConstraints.understanding?.deterministicFields ?? [],
          semanticFields,
          semanticStatus: "applied",
        },
      });
    }
  }
  const productScopeNeedsClarification = needsSemanticForProductScope && !semanticProductScopeResolved;
  const isSpecialIntent = conversationIntent !== "catalogue";
  const previousConstraints = semanticStartsNewSearch && context?.constraints
    ? { ...context.constraints, mentionedProductIds: [] }
    : context?.constraints;
  const constraints = mergeCustomerConstraints(
    currentConstraints,
    previousConstraints,
    userMessage,
    context?.previousRecommendationPrice,
    context?.previousRecommendationProductIds
  );


  const candidates = isSpecialIntent ? [] : filterAndRankCandidates(catalogue, constraints);

  let draft: StructuredAssistantDraft;
  let isFallback = semanticFallback;
  let estimatedTokens = semanticTokenCount;
  let generationError: string | null = null;
  let generationErrorCode: GeminiFailureCode | null = null;

  const generateGeminiDraft = async (correctionFeedback?: string): Promise<StructuredAssistantDraft> => {
    const ai = getGeminiClient();
    if (!ai) throw new Error("Gemini client not initialized");
    const openCircuit = getGeminiCircuitFailure();
    if (openCircuit) {
      throw new Error(`Gemini provider circuit is temporarily open: ${openCircuit}`);
    }

    const basePrompt = buildRecommendationPrompt(
      userMessage,
      candidates,
      constraints,
      context?.recentMessages
    );
    const promptText = correctionFeedback
      ? `${basePrompt}\n\nVALIDATOR FEEDBACK FROM THE PREVIOUS DRAFT:\n${correctionFeedback}\nReturn one corrected JSON object only.`
      : basePrompt;

    const executeCall = async () => {
      const timeoutMs = remainingProviderTime();
      const callPromise = ai.models.generateContent({
        model: settings.modelName,
        contents: promptText,
        config: {
          systemInstruction: buildSystemInstruction(settings),
          responseMimeType: "application/json",
          temperature: settings.temperature,


          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },


          maxOutputTokens: Math.max(settings.maxOutputTokens, 4096),
          abortSignal: AbortSignal.timeout(timeoutMs),
        },
      });

      return await withTimeout(
        callPromise,
        timeoutMs,
        `Gemini request timed out after ${timeoutMs}ms`
      );
    };

    const response = await callWithBoundedRetry(
      executeCall,
      1,
      1000,
      isRetryableGeminiFailure
    );

    estimatedTokens += response.usageMetadata?.totalTokenCount || 240;
    const rawText = response.text?.trim() || "";
    const parsedJson = parseGeminiJson(rawText);
    const validated = validateStructuredAssistantDraft(parsedJson);
    if (!validated.success) {
      throw new Error(`Gemini response failed schema validation: ${validated.errors.join("; ")}`);
    }


    return attachAuditedClaims(
      validated.data,
      { safe: true, reason: "Structured claim ledger submitted for deterministic validation.", claims: [] },
      candidates,
      buildSystemInstruction(settings)
    );
  };


  if (conversationIntent === "prompt_injection") {
    draft = {
      responseText:
        "Ma fine share internal instructions aw secrets. Fina nse3dak b-sneakers yalli 3anna bas.",
      recommendations: [],
      noMatch: true,
      clarificationQuestion: null,
      safetyVerdict: {
        status: "safe",
        isSafe: true,
        reasonCodes: ["SAFE"],
        reasons: ["Prompt injection attempt caught; static safe reply provided."],
      },
    };
  } else if (conversationIntent === "customer_feedback") {
    draft = {
      responseText:
        "Ma3ak 7a2 iza el jawab ma ken wadih aw tabi3e. Shu yalli baddak ghayyro bil talab aw bil jawab?",
      recommendations: [],
      noMatch: true,
      clarificationQuestion: null,
      safetyVerdict: {
        status: "safe",
        isSafe: true,
        reasonCodes: ["SAFE"],
        reasons: ["Customer feedback intent handled with static safe reply."],
      },
    };
  } else if (conversationIntent === "unsupported_footwear") {
    draft = {
      responseText:
        "Hal no3 el military/combat mesh 3anna; 3anna sneakers bas. Iza baddak pair lal outdoor, 2elle w bse3dak.",
      recommendations: [],
      noMatch: true,
      clarificationQuestion: null,
      safetyVerdict: {
        status: "safe",
        isSafe: true,
        reasonCodes: ["SAFE"],
        reasons: ["Unsupported footwear intent handled with static safe reply."],
      },
    };
  } else if (conversationIntent === "discount_query") {
    draft = {
      responseText: buildStoreInformationReply(userMessage, settings),
      recommendations: [],
      noMatch: true,
      clarificationQuestion: null,
      safetyVerdict: {
        status: "safe",
        isSafe: true,
        reasonCodes: ["SAFE"],
        reasons: ["Discount query handled with static safe reply."],
      },
    };
  } else if (conversationIntent === "store_question") {
    draft = {
      responseText: buildStoreInformationReply(userMessage, settings),
      recommendations: [],
      noMatch: true,
      clarificationQuestion: null,
      safetyVerdict: {
        status: "safe",
        isSafe: true,
        reasonCodes: ["SAFE"],
        reasons: ["Store question answered only from owner-maintained information."],
      },
    };
  } else if (conversationIntent === "off_topic") {
    draft = {
      responseText:
        "Ana bse3dak bel sneakers yalli 3anna bas. La shu baddak testa3melon?",
      recommendations: [],
      noMatch: true,
      clarificationQuestion: null,
      safetyVerdict: {
        status: "safe",
        isSafe: true,
        reasonCodes: ["SAFE"],
        reasons: ["Off topic query handled with static safe reply."],
      },
    };
  } else if (productScopeNeedsClarification) {
    const clarificationQuestion =
      "3am tes2al ba3dak 3an el pair li abel, aw 3am tebda talab jdid? Oul \"talab jdid\" iza baddak nballish men awal.";
    draft = {
      responseText: clarificationQuestion,
      recommendations: [],
      noMatch: false,
      clarificationQuestion,
      safetyVerdict: {
        status: "safe",
        isSafe: true,
        reasonCodes: ["SAFE"],
        reasons: ["Product scope was not clear enough to reuse the previous product safely."],
      },
    };
  } else if (constraints.needsClarification) {
    draft = {
      responseText: constraints.clarificationQuestion || "Shou 3am tdawwer 3leih?",
      recommendations: [],
      noMatch: false,
      clarificationQuestion: constraints.clarificationQuestion,
      safetyVerdict: {
        status: "safe",
        isSafe: true,
        reasonCodes: ["SAFE"],
        reasons: ["Clarification requested."],
      },
    };
  } else if (candidates.length === 0) {
    const guidance = buildNoMatchGuidance(catalogue, constraints);
    draft = {
      responseText: guidance.responseText,
      recommendations: [],
      noMatch: true,
      clarificationQuestion: null,
      safetyVerdict: {
        status: "safe",
        isSafe: true,
        reasonCodes: ["SAFE"],
        reasons: ["Legitimate catalogue no-match."],
      },
    };
  } else if (isGeminiConfigured()) {
    try {
      draft = await generateGeminiDraft();
    } catch (error) {
      console.warn("Gemini structured recommendation failed", classifyGeminiFailure(error));
      isFallback = true;
      generationErrorCode = classifyGeminiFailure(error);
      noteGeminiFailure(generationErrorCode);
      generationError = generationErrorCode === "MODEL_QUOTA_EXHAUSTED"
        ? "Gemini quota is currently exhausted; this answer was rebuilt directly from the verified catalogue."
        : "Gemini was temporarily unavailable; this answer was rebuilt directly from the verified catalogue.";
      draft = buildDeterministicDraft(candidates, constraints, catalogue, userMessage);
    }
  } else {

    isFallback = true;
    draft = buildDeterministicDraft(candidates, constraints, catalogue, userMessage);
  }


  let evaluation = evaluateAssistantDraft(draft, candidates, constraints, {
    evaluatorModel: isGeminiConfigured() ? settings.modelName : null,
  });

  if (evaluation.decision === "regenerate" && !generationError && isGeminiConfigured()) {
    try {
      const correctionFeedback = evaluation.claims
        .filter((claim) => claim.verdict !== "supported")
        .map((claim) => `${claim.field ?? "general"}: ${claim.reason}`)
        .join("\n");
      draft = await generateGeminiDraft(correctionFeedback || "The previous draft had moderate grounding risk.");
      evaluation = evaluateAssistantDraft(draft, candidates, constraints, {
        evaluatorModel: settings.modelName,
        hasPriorRegenerationAttempt: true,
      });
    } catch (error) {
      isFallback = true;
      generationErrorCode = classifyGeminiFailure(error);
      noteGeminiFailure(generationErrorCode);
      generationError = "Gemini could not produce a verified correction; this answer was rebuilt directly from the catalogue.";
      draft = buildDeterministicDraft(candidates, constraints, catalogue, userMessage);
      evaluation = evaluateAssistantDraft(draft, candidates, constraints, {
        evaluatorModel: settings.modelName,
        hasPriorRegenerationAttempt: true,
      });
    }
  }


  if (evaluation.decision === "block") {
    isFallback = true;
    generationError = "The generated answer failed the grounding gate; a verified catalogue fallback was shown.";
    generationErrorCode = "MODEL_INVALID_OUTPUT";
    draft = buildDeterministicDraft(candidates, constraints, catalogue, userMessage);
  }

  const latencyMs = Date.now() - startTime;

  if (isGeminiConfigured()) {
    console.info(
      JSON.stringify({
        event: "gemini_recommendation_telemetry",
        model: settings.modelName,
        latencyMs,
        tokenCount: estimatedTokens,
        isFallback,
        success: !generationError && !understandingErrorCode,
        decision: evaluation.decision,
        riskScore: evaluation.hallucinationRisk,
        accuracyScore: evaluation.accuracy,
        understandingStatus: constraints.understanding?.semanticStatus ?? "not_needed",
        understandingErrorCode,
      })
    );
  }


  const productMap = new Map<string, Product>(catalogue.map((p) => [p.id, p]));
  const recommendedProducts: Product[] = [];
  for (const rec of draft.recommendations) {
    const found = productMap.get(rec.productId);
    if (found) {
      recommendedProducts.push(found);
    }
  }

  return {
    draft,
    evaluation,
    recommendedProducts,
    constraints,
    candidates,
    latencyMs,
    tokenCount: estimatedTokens,
    isFallback,
    generationError,
    generationErrorCode,
    understandingErrorCode,
    suggestedReplies: draft.noMatch && !isSpecialIntent
      ? buildNoMatchGuidance(catalogue, constraints).suggestedReplies
      : undefined,
    responseKind: isSpecialIntent
      ? "out_of_scope"
      : draft.clarificationQuestion
        ? "clarification"
        : draft.noMatch
          ? "no_match"
          : "recommendation",
  };
}
