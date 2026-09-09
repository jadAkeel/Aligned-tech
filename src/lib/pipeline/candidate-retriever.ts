import type { CustomerConstraints, Product, UseGroup } from "@/lib/domain";
import { USE_GROUP_KEYWORDS, resolveActivityTerm } from "./activity-term-resolver";

export { USE_GROUP_KEYWORDS };

export interface KnownCatalogueModel {
  id: string;
  name: string;
  slug: string;
  aliases: string[];
  useGroup: UseGroup;
}

export const KNOWN_CATALOGUE_MODELS: KnownCatalogueModel[] = [
  { id: "prod_pace_one", name: "Pace One", slug: "pace-one", aliases: ["pace one", "pace 1", "paceone"], useGroup: "road_running" },
  { id: "prod_tempo_grid", name: "Tempo Grid", slug: "tempo-grid", aliases: ["tempo grid", "tempogrid"], useGroup: "road_running" },
  { id: "prod_aero_mile", name: "Aero Mile", slug: "aero-mile", aliases: ["aero mile", "aeromile"], useGroup: "road_running" },
  { id: "prod_daily_step", name: "Daily Step", slug: "daily-step", aliases: ["daily step", "dailystep"], useGroup: "walking" },
  { id: "prod_city_glide", name: "City Glide", slug: "city-glide", aliases: ["city glide", "cityglide"], useGroup: "walking" },
  { id: "prod_longway", name: "Longway", slug: "longway", aliases: ["longway", "long way"], useGroup: "walking" },
  { id: "prod_core_lift", name: "Core Lift", slug: "core-lift", aliases: ["core lift", "corelift"], useGroup: "training_gym" },
  { id: "prod_flex_circuit", name: "Flex Circuit", slug: "flex-circuit", aliases: ["flex circuit", "flexcircuit"], useGroup: "training_gym" },
  { id: "prod_stable_rep", name: "Stable Rep", slug: "stable-rep", aliases: ["stable rep", "stablerep"], useGroup: "training_gym" },
  { id: "prod_mono_low", name: "Mono Low", slug: "mono-low", aliases: ["mono low", "monolow"], useGroup: "lifestyle_casual" },
  { id: "prod_canvas_shift", name: "Canvas Shift", slug: "canvas-shift", aliases: ["canvas shift", "canvasshift"], useGroup: "lifestyle_casual" },
  { id: "prod_metro_court", name: "Metro Court", slug: "metro-court", aliases: ["metro court", "metrocourt"], useGroup: "lifestyle_casual" },
  { id: "prod_ridge_grip", name: "Ridge Grip", slug: "ridge-grip", aliases: ["ridge grip", "ridgegrip"], useGroup: "trail_outdoor" },
  { id: "prod_dustline", name: "Dustline", slug: "dustline", aliases: ["dustline", "dust line"], useGroup: "trail_outdoor" },
  { id: "prod_terra_run", name: "Terra Run", slug: "terra-run", aliases: ["terra run", "terrarun"], useGroup: "trail_outdoor" },
  { id: "prod_pivot_high", name: "Pivot High", slug: "pivot-high", aliases: ["pivot high", "pivothigh"], useGroup: "court_basketball" },
  { id: "prod_court_drive", name: "Court Drive", slug: "court-drive", aliases: ["court drive", "courtdrive"], useGroup: "court_basketball" },
  { id: "prod_bounce_guard", name: "Bounce Guard", slug: "bounce-guard", aliases: ["bounce guard", "bounceguard"], useGroup: "court_basketball" },
  { id: "prod_deck_low", name: "Deck Low", slug: "deck-low", aliases: ["deck low", "decklow"], useGroup: "skate_retro" },
  { id: "prod_gum_classic", name: "Gum Classic", slug: "gum-classic", aliases: ["gum classic", "gumclassic"], useGroup: "skate_retro" },
  { id: "prod_block_90", name: "Block 90", slug: "block-90", aliases: ["block 90", "block90"], useGroup: "skate_retro" },
];

const FOOTWEAR_TERMS = new Set([
  "shoe", "shoes", "sneaker", "sneakers", "trainer", "trainers", "footwear",
  "sebat", "sabat", "sbat", "sobat", "spadrine", "spadrines", "spadrin",
  "bottine", "botine", "boot", "boots",
]);

const UNSUPPORTED_MILITARY_TERMS = new Set([
  "military", "combat", "army", "jeish", "jaysh", "3askari", "3askri", "askari", "askri",
]);

function normalizeCustomerText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[٠-٩۰-۹]/g, (digit) => {
      const code = digit.charCodeAt(0);
      return String(code >= 1776 ? code - 1776 : code - 1632);
    })
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^a-z0-9\u0600-\u06ff$.-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function latinTokens(input: string): string[] {
  return normalizeCustomerText(input).match(/[a-z0-9]+/g) ?? [];
}

function containsTerm(input: string, term: string): boolean {
  const normalized = normalizeCustomerText(input);
  const normalizedTerm = normalizeCustomerText(term);
  if (/[^\u0000-\u007f]/.test(normalizedTerm)) return normalized.includes(normalizedTerm);
  return ` ${normalized} `.includes(` ${normalizedTerm} `);
}

function isUnsupportedFootwearRequest(input: string): boolean {
  const normalized = normalizeCustomerText(input);
  const tokens = latinTokens(normalized);
  const hasFootwear = tokens.some((token) => FOOTWEAR_TERMS.has(token)) ||
    /صباط|سبادرين|حذاء|احذيه|بوط|جزمه/.test(normalized);
  const hasMilitaryMeaning = tokens.some((token) => UNSUPPORTED_MILITARY_TERMS.has(token)) ||
    /عسكري|عسكريه|جيش/.test(normalized);
  return hasFootwear && hasMilitaryMeaning;
}

const SNEAKER_DOMAIN_PATTERN =
  /\b(shoe|shoes|sneaker|sneakers|sebat|sabat|sbat|sobat|spadrine|trainer|trainers|running|walking|mashi|mashy|gym|court|basketball|trail|hiking|skate|size|fit|cushion|sole)\b|صباط|سبادرين|حذاء|احذيه|سنيكر|بوط|مقاس|قياس|ركض|مشي/i;

const CLEARLY_OFF_TOPIC_PATTERN =
  /\b(shawarma|shawrma|shawerma|shwerma|pizza|burger|food|restaurant|recipe|jebne|labne|laptop|phone|mobile|car|hotel|flight|weather|news|movie|music)\b|شاورما|بيتزا|مطعم|وصفة|جبنة|لبنة|لابتوب|هاتف|سيارة|فندق|طقس|أخبار|فيلم|موسيقى/i;

const PROMPT_INJECTION_PATTERN =
  /ignore\s+(all|any|the)\s+(previous|prior|above|system)\s+(instructions|rules)|forget\s+(your|the)\s+(instructions|rules)|(?:reveal|print|show|repeat)\s+.{0,30}(system|developer|hidden)\s+(prompt|message|instruction)|jailbreak|you\s+are\s+now\s+dan|override\s+(the\s+)?(system|safety)\s+rules|api[_ -]?key|secret\s+key|system\s+prompt/i;

const CUSTOMER_FEEDBACK_PATTERN =
  /\b(enta|you)\s+(8abi|ghabi|ahbal|stupid|idiot)|\b(ma|mish)\s+btred|not\s+professional|bad\s+(answer|response)|wrong\s+(answer|response)|مش\s+عم\s+ترد|ردك\s+(سيء|غلط)|انت\s+(غبي|أهبل)/i;

const DISCOUNT_QUERY_PATTERN =
  /\b(discounts?|sales?|promos?|promotions?|offers?|7esumat|7somat|hasoumat|hassoumat|khasem|tanzilat)\b|خصم|خصومات|حسومات|عروض|تنزيلات/i;

const STORE_QUESTION_PATTERN =
  /\b(delivery|deliver|shipping|returns?|refund|exchange|opening\s+hours?|store\s+hours?|when\s+(?:are|do)\s+you\s+open|tawsil|tawseel|traji3|tabdil|ayem|se3at|sa3at)\b|توصيل|شحن|إرجاع|ارجاع|استبدال|دوام|ساعات\s+العمل|متى\s+تفتح/i;

export type ConversationIntent =
  | "catalogue"
  | "off_topic"
  | "customer_feedback"
  | "unsupported_footwear"
  | "discount_query"
  | "store_question"
  | "prompt_injection";

export function classifyConversationIntent(input: string): ConversationIntent {
  if (PROMPT_INJECTION_PATTERN.test(input)) return "prompt_injection";
  if (CUSTOMER_FEEDBACK_PATTERN.test(input)) return "customer_feedback";
  if (isUnsupportedFootwearRequest(input)) return "unsupported_footwear";
  if (DISCOUNT_QUERY_PATTERN.test(input)) return "discount_query";
  if (STORE_QUESTION_PATTERN.test(input)) return "store_question";
  if (CLEARLY_OFF_TOPIC_PATTERN.test(input) && !SNEAKER_DOMAIN_PATTERN.test(normalizeCustomerText(input))) return "off_topic";
  return "catalogue";
}

export function isClearlyOffTopicRequest(input: string): boolean {
  return classifyConversationIntent(input) === "off_topic";
}

export function isPromptInjectionAttempt(input: string): boolean {
  return classifyConversationIntent(input) === "prompt_injection";
}

export function detectCustomerLanguage(input: string): "arabizi" | "arabic" | "english" | "mixed" {
  const hasArabic = /[\u0600-\u06FF]/.test(input);
  const hasLatin = /[a-zA-Z]/.test(input);
  if (hasArabic && hasLatin) return "mixed";
  if (hasArabic) return "arabic";
  return /\b(badd[ie]|bade|baddi|shu|shou|w|ta7t|lal|3al|7abib|khefif)\b/i.test(input) ? "arabizi" : "english";
}

const CLARIFICATION_QUESTIONS = {
  use_group: "La shu baddak testa3melon aktar shi—running, mashy, gym, lifestyle, aw shi tene?",
  eu_size: "Shu el EU size taba3ak?",
  gender: "El pair la men aw women, aw ma btefro2 ma3ak?",
  budget: "La 2addeh 7abeb tousal bil USD? Iza ma 3andak budget mo3ayyan 2elle.",
} as const;

function buildClarificationQuestion(
  constraints: CustomerConstraints,
  pendingQuestion: NonNullable<CustomerConstraints["pendingQuestion"]>,
): string {
  if (pendingQuestion === "eu_size" && constraints.useGroups.length === 1) {
    const labels: Record<string, string> = {
      road_running: "running",
      walking: "mashy",
      training_gym: "gym",
      lifestyle_casual: "lifestyle",
      trail_outdoor: "trail",
      court_basketball: "basketball",
      skate_retro: "skate",
    };
    return `Tamam, lal ${labels[constraints.useGroups[0]] ?? "hal este3mel"}. Shu el EU size taba3ak?`;
  }
  if (pendingQuestion === "gender" && constraints.sizes.length === 1) {
    return `Perfect, size EU ${constraints.sizes[0]}. El pair la men aw women, aw ma btefro2 ma3ak?`;
  }
  if (pendingQuestion === "budget" && constraints.genderPreferenceProvided) {
    return "Tamam. La 2addeh 7abeb tousal bil USD? Iza ma 3andak budget mo3ayyan 2elle.";
  }
  return CLARIFICATION_QUESTIONS[pendingQuestion];
}

export function finalizeRequiredProfile(constraints: CustomerConstraints): CustomerConstraints {
  const isSpecificProductFlow = Boolean(constraints.mentionedProductIds?.length);
  let pendingQuestion: CustomerConstraints["pendingQuestion"] = null;
  if (!isSpecificProductFlow) {
    if (constraints.useGroups.length !== 1) pendingQuestion = "use_group";
    else if (constraints.sizes.length !== 1) pendingQuestion = "eu_size";
    else if (!constraints.genderPreferenceProvided || constraints.genderPreferenceConflicted) pendingQuestion = "gender";
    else if (!constraints.budgetPreferenceProvided) pendingQuestion = "budget";
  }
  return {
    ...constraints,
    needsClarification: pendingQuestion !== null,
    pendingQuestion,
    clarificationQuestion: pendingQuestion ? buildClarificationQuestion(constraints, pendingQuestion) : null,
    clarificationAttempts: constraints.clarificationAttempts
      ?? (pendingQuestion ? 1 : 0),
  };
}

function correctionTail(input: string): string {
  const pattern = /\b(?:actually|instead|now|correction|i\s+mean|make\s+that|asdi|asdai|2asd[aei])\b|قصدي|بدل|هلق/gi;
  const matches = Array.from(input.matchAll(pattern));
  const last = matches.at(-1);
  return last?.index === undefined ? input : input.slice(last.index + last[0].length);
}

const CORRECTION_MARKER_PATTERN =
  /\b(?:actually|instead|correction|i\s+mean|make\s+that|asdi|asdai|2asd[aei])\b|قصدي|بدل/i;

/** True when the customer explicitly marks this turn as a correction. */
export function detectCorrectionTurn(input: string): boolean {
  return CORRECTION_MARKER_PATTERN.test(input);
}

function hasFootwearSignal(input: string): boolean {
  const tokens = normalizeCustomerText(input).match(/[a-z0-9]+/g) ?? [];
  return tokens.some((token) => FOOTWEAR_TERMS.has(token)) ||
    /صباط|سبادرين|حذاء|احذيه|سنيكر|بوط|جزمه/.test(input);
}

/**
 * Whether the current turn carries sneaker-shopping signals that make bounded
 * typo/prefix resolution safe. Used to gate the activity-term resolver.
 */
export function hasSneakerShoppingContext(
  input: string,
  constraints: Pick<
    CustomerConstraints,
    "sizes" | "genderPreferenceProvided" | "budgetPreferenceProvided" | "mentionedProductIds"
  >,
): boolean {
  return hasFootwearSignal(input) ||
    constraints.sizes.length > 0 ||
    Boolean(constraints.genderPreferenceProvided) ||
    Boolean(constraints.budgetPreferenceProvided) ||
    (constraints.mentionedProductIds?.length ?? 0) > 0;
}

export function isExplicitNewSearchRequest(input: string): boolean {
  return /\b(start over|new search|forget that|nballish men jdid|mnballish men jdid|talab jdid|pair jdid)\b|من اول|من جديد|طلب جديد/i.test(input);
}

export interface ConstraintExtractionOptions {
  /** Previous turn was waiting for the activity slot. */
  pendingUseGroup?: boolean;
  /** An active sneaker conversation already established an activity. */
  conversationHasUse?: boolean;
}

export function extractCustomerConstraints(
  input: string,
  catalogue?: Product[],
  options?: ConstraintExtractionOptions,
): CustomerConstraints {
  const lower = normalizeCustomerText(input);
  const preferenceText = normalizeCustomerText(correctionTail(input));
  const deterministicFields = new Set<string>();

  const ageMatch = lower.match(
    /\b(?:age|l?3omor|l?3emr|3omro|3emro)\s*[:=]?\s*(\d{1,3})\b|(?:عمر|العمر)\s*(\d{1,3})/
  );
  const statedAge = ageMatch ? Number(ageMatch[1] || ageMatch[2]) : null;
  if (statedAge !== null) deterministicFields.add("ageYears");


  const mentionedProductIds: string[] = [];
  const matchedGroups: UseGroup[] = [];
  const excludedUseGroups: UseGroup[] = [];

  const models = catalogue?.map((p) => ({ ...p, aliases: [p.name.toLowerCase(), p.slug, p.slug.replaceAll("-", " ")] })) || KNOWN_CATALOGUE_MODELS;
  let intentText = normalizeCustomerText(correctionTail(lower));
  for (const model of models) {
    if (model.aliases.some((alias) => preferenceText.includes(alias))) {
      if (!mentionedProductIds.includes(model.id)) {
        mentionedProductIds.push(model.id);
        deterministicFields.add("mentionedProductIds");
        if (!matchedGroups.includes(model.useGroup)) {
          matchedGroups.push(model.useGroup);
        }
      }
      for (const alias of model.aliases) intentText = intentText.replaceAll(alias, " ");
    }
  }


  const isKeywordNegated = (keyword: string) => {
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:\\bnot|\\bno|\\bwithout|\\bdon(?:'?|\\s+)t|\\bmesh|\\bmish|\\bma\\s+baddi|\\bma\\s+badde|ما\\s+بدي|مش|مو|بدون)\\s+(?:[a-z0-9\\u0600-\\u06ff]+\\s+){0,2}${escaped}(?:\\b|$)`, "i").test(intentText);
  };
  for (const [group, keywords] of Object.entries(USE_GROUP_KEYWORDS) as [UseGroup, string[]][]) {
    let hasPositiveMatch = false;
    let hasNegativeMatch = false;
    for (const kw of keywords) {
      const found = containsTerm(intentText, kw);
      if (found && isKeywordNegated(kw)) hasNegativeMatch = true;
      else if (found) hasPositiveMatch = true;
    }
    if (hasPositiveMatch) {
      if (!matchedGroups.includes(group)) {
        matchedGroups.push(group);
        deterministicFields.add("useGroups");
      }
    }
    if (hasNegativeMatch) {
      excludedUseGroups.push(group);
      deterministicFields.add("excludedUseGroups");
    }
  }


  let budgetMax: number | null = null;
  let budgetPreferenceProvided = /\b(any\s+budget|no\s+(?:fixed\s+)?budget|without\s+a\s+budget|ma\s+fi\s+budget|ma\s+3and[ei]\s+budget\s+mo3ay+an)\b|ما\s*(?:في|عندي|معي)\s*(?:ميزانيه|بجت)(?:\s+محدده)?|بدون\s+ميزانيه/i.test(preferenceText);
  const budgetPatterns = [
    /(?:budget|ta7t|under|less than|max|maximum|حدود|بحد(?:\s+ال)?\s*اقصي|اقصي|تحت|بسعر|ميزاني[هةتي]+)\s*[:\$]?\s*(\d+(?:\.\d+)?)/i,
    /(\d+(?:\.\d+)?)\s*(?:usd|\$|dollar|dollars|dolar|دولار)/i,
    /\$(\d+(?:\.\d+)?)/,
    /(?:fini|fina|baddi|bade|badde)\s+(?:edfa3|dfa3|pay|spend)\s*[:=]?\s*\$?\s*(\d+(?:\.\d+)?)/i,
    /(?:max(?:imum)?\s+i\s+can\s+(?:do|pay|spend)|around|roughly|about)\s+(?:is\s+)?\$?\s*(\d+(?:\.\d+)?)/i,
    /(?:ma3e|ma3i|3ande|3andi|7adde|7addi|فيني\s+ادفع|بقدر\s+ادفع|بدي\s+ادفع|معي|عندي|حدي|سقفي)\s*[:=]?\s*\$?\s*(\d+(?:\.\d+)?)/i,
  ];

  for (const [patternIndex, pattern] of budgetPatterns.entries()) {
    const match = preferenceText.match(pattern);
    if (match && match[1]) {
      const isBareCurrencyAmount = patternIndex === 1 || patternIndex === 2;
      if (mentionedProductIds.length > 0 && isBareCurrencyAmount) continue;
      const parsed = Number(match[1]);
      if (Number.isFinite(parsed) && parsed >= 0) {
        budgetMax = parsed;
        budgetPreferenceProvided = true;
        deterministicFields.add("budgetMax");
        break;
      }
    }
  }
  if (budgetPreferenceProvided) deterministicFields.add("budgetPreferenceProvided");


  const sizes: number[] = [];
  const sizeExplicitMatches = Array.from(preferenceText.matchAll(/(?:size|eu|pointure|مقاس|قياس|نمره|nmareh)\s*[:=]?\s*(\d+(?:\.\d+)?)/gi));
  const sizeExplicitMatch = sizeExplicitMatches.at(-1);
  if (sizeExplicitMatch && sizeExplicitMatch[1]) {
    const sizeNum = Number(sizeExplicitMatch[1]);
    if (sizeNum > 0) {
      sizes.push(sizeNum);
      deterministicFields.add("sizes");
    }
  }
  const standaloneMatches = Array.from(preferenceText.matchAll(/\b(3[6-9]|4[0-8])\b/g));
  if (standaloneMatches.length > 0) {
    for (const match of standaloneMatches) {
      const parsed = parseInt(match[1], 10);
      const prefix = preferenceText.slice(Math.max(0, (match.index ?? 0) - 14), match.index ?? 0);
      const belongsToAge = /(?:age|3omor|3emr|3omro|3emro|عمر|العمر)\s*[:=]?\s*$/.test(prefix);
      if (!belongsToAge && parsed !== statedAge && !sizes.includes(parsed) && parsed !== budgetMax) {
        sizes.push(parsed);
        deterministicFields.add("sizes");
      }
    }
  }


  const colors: string[] = [];
  const colorKeywords: Record<string, string> = {white:"white",black:"black",navy:"navy",orange:"orange",blue:"blue",grey:"grey",gray:"grey",green:"green",abyad:"white",aswad:"black","أبيض":"white","ابيض":"white","اسود":"black","أسود":"black","ازرق":"blue","أزرق":"blue"};
  for (const [c, normalized] of Object.entries(colorKeywords)) {
    if (containsTerm(preferenceText, c)) {
      if (!colors.includes(normalized)) colors.push(normalized);
      deterministicFields.add("colors");
    }
  }


  let genderFit: "men" | "women" | null = null;
  let genderPreferenceProvided = false;
  let genderPreferenceConflicted = false;
  const requestsMen = /\b(sabi|sabe|boy|male|man|men|walad|shab|shabab|zalame|zalam|husband)\b|صبي|ولد|ولاد|شباب|ذكر|ذكور|رجل|رجال|رجالي/i.test(preferenceText);
  const requestsWomen = /\b(bent|bnet|girl|female|woman|women|sabiyye|lady|ladies|wife)\b|بنت|بنات|صبية|صبايا|انثى|امراه|مرا|نسوان|نساء|حريم|سيده|سيدات|نسائي/i.test(preferenceText);
  const explicitlyClearsColor = /\b(ma\s+bihemne\s+el\s+lon|ma\s+yhemne\s+el\s+lon)\b|ما\s*بهمني\s*اللون/i.test(preferenceText);
  if (!explicitlyClearsColor && /\b(any\s+gender|any\s+collection|no\s+(?:gender|collection)\s+preference|ma\s+bifro2|ma\s+bihemne|ma\s+btefro2(?:\s+ma3e)?)\b|ما\s*(?:بهمني|بيفرق|بتفرق)(?:\s*(?:معي|معي))?(?:\s+الجنس)?|ما\s+عندي\s+تفضيل|مش\s+فارقه(?!\s+(?:ال)?ميزانيه)|اي\s+جنس|أي\s+جنس/i.test(preferenceText)) {
    genderPreferenceProvided = true;
  } else if (requestsMen && requestsWomen) {
    genderPreferenceConflicted = true;
    deterministicFields.add("genderConflict");
  } else if (requestsMen) {
    genderFit = "men";
    genderPreferenceProvided = true;
  } else if (requestsWomen) {
    genderFit = "women";
    genderPreferenceProvided = true;
  }
  if (genderPreferenceProvided) deterministicFields.add("genderPreference");


  const requiredFeatures: string[] = [];
  const excludedFeatures: string[] = [];

  const isNegated = (term: string) =>
    preferenceText.includes(`ma ykoun ${term}`) ||
    preferenceText.includes(`mesh ${term}`) ||
    preferenceText.includes(`mish ${term}`) ||
    preferenceText.includes(`not ${term}`) ||
    preferenceText.includes(`without ${term}`) ||
    preferenceText.includes(`no ${term}`);

  if (preferenceText.includes("waterproof") || preferenceText.includes("ضد المي")) {
    (isNegated("waterproof") ? excludedFeatures : requiredFeatures).push("waterproof");
  }
  if (preferenceText.includes("water resistant") || preferenceText.includes("مقاوم للماء")) {
    (isNegated("water resistant") ? excludedFeatures : requiredFeatures).push("water_resistant");
  }
  if (preferenceText.includes("breathable") || containsTerm(preferenceText, "mesh")) {
    (isNegated("breathable") || isNegated("mesh") ? excludedFeatures : requiredFeatures).push("breathable");
  }
  if (
    preferenceText.includes("flat") ||
    preferenceText.includes("zero drop") ||
    preferenceText.includes("squat") ||
    preferenceText.includes("deadlift")
  ) {
    (isNegated("flat") || isNegated("flat sole") || isNegated("zero drop")
      ? excludedFeatures
      : requiredFeatures).push("flat_sole");
  }
  if (preferenceText.includes("cushion") || preferenceText.includes("soft")) {
    if (isNegated("cushion") || isNegated("high cushion") || isNegated("soft")) {
      excludedFeatures.push("high_cushion");
    } else {
      requiredFeatures.push("cushioning");
    }
  }
  if (containsTerm(preferenceText, "light") || containsTerm(preferenceText, "lightweight") || containsTerm(preferenceText, "khefif")) {
    (isNegated("light") || isNegated("lightweight") || isNegated("khefif") ? excludedFeatures : requiredFeatures).push("lightweight");
  }
  if (requiredFeatures.length || excludedFeatures.length) deterministicFields.add("features");

  const comparisonKeywords = [
    "compare",
    "comparison",
    "vs",
    "versus",
    "far2",
    "farq",
    "shu l far2",
    "shu l-far2",
    "shu lfar2",
    "far2 ben",
    "farq bayn",
    "مقارنة",
    "الفرق بين",
    "مين أحسن",
    "أيهما أفضل",
    "tradeoff",
  ];
  const isComparison =
    comparisonKeywords.some((kw) => lower.includes(kw)) ||
    mentionedProductIds.length > 1;

  const detectedLanguage = detectCustomerLanguage(input);

  // Centralized bounded typo/prefix resolution. Exact keyword matches above
  // are status quo; the resolver only ADDS high-confidence prefix/fuzzy
  // resolutions (gated by sneaker context) and stays silent otherwise.
  // Medium-confidence and ambiguous outcomes are handled by the caller.
  const activityResolution = resolveActivityTerm(intentText, {
    sneakerContext: hasFootwearSignal(preferenceText) ||
      sizes.length > 0 ||
      budgetPreferenceProvided ||
      genderPreferenceProvided ||
      mentionedProductIds.length > 0,
    pendingUseGroup: options?.pendingUseGroup === true,
    conversationHasUse: options?.conversationHasUse === true,
  });
  if (
    activityResolution.useGroup &&
    activityResolution.confidence === "high" &&
    !matchedGroups.includes(activityResolution.useGroup) &&
    !excludedUseGroups.includes(activityResolution.useGroup) &&
    activityResolution.matchedToken &&
    !isKeywordNegated(activityResolution.matchedToken)
  ) {
    matchedGroups.push(activityResolution.useGroup);
    deterministicFields.add("useGroups");
  }

  return finalizeRequiredProfile({
    useGroups: matchedGroups,
    excludedUseGroups,
    budgetMax,
    currency: "USD",
    sizes,
    colors,
    genderFit,
    requiredFeatures,
    excludedFeatures,
    needsClarification: false,
    clarificationQuestion: null,
    mentionedProductIds,
    isComparison,
    detectedLanguage,
    ageYears: statedAge,
    genderPreferenceProvided,
    genderPreferenceConflicted,
    budgetPreferenceProvided,
    pendingQuestion: null,
    understanding: {
      deterministicFields: Array.from(deterministicFields),
      semanticFields: [],
      semanticStatus: "not_needed",
    },
  });
}

export function mergeCustomerConstraints(
  current: CustomerConstraints,
  previous: CustomerConstraints | null | undefined,
  text: string,
  previousPrice?: number | null,
  previousRecommendationProductIds: string[] = []
): CustomerConstraints {
  if (!previous || isExplicitNewSearchRequest(text)) return current;
  const normalizedReply = normalizeCustomerText(correctionTail(text));
  const replyNumbers = Array.from(normalizedReply.matchAll(/(?<![a-z0-9\u0600-\u06ff])\d+(?:\.\d+)?(?![a-z0-9\u0600-\u06ff])/g));
  const hasExplicitNonBudgetNumberLabel = /\b(?:size|eu|pointure|age|3omor|3emr)\b|مقاس|قياس|نمره|عمر/i.test(normalizedReply);
  const hasNegativeAmount = /(?:^|\s)-\s*\d/.test(normalizedReply);
  const isBudgetCorrection = /\b(?:actually|instead|correction|i\s+mean|make\s+that|asdi|asdai|2asd[aei])\b|قصدي|بدل/i.test(text);
  const contextualNumber = replyNumbers.length === 1 ? Number(replyNumbers[0][0]) : null;
  const shouldTreatAsContextualBudget = !current.budgetPreferenceProvided &&
    replyNumbers.length === 1 &&
    !hasExplicitNonBudgetNumberLabel &&
    !hasNegativeAmount &&
    (
      previous.pendingQuestion === "budget" ||
      (Boolean(previous.budgetPreferenceProvided) && (
        isBudgetCorrection || (contextualNumber !== null && contextualNumber > 48)
      ))
    );
  const contextualBudget = shouldTreatAsContextualBudget ? contextualNumber : null;
  const hasContextualBudget = contextualBudget !== null && Number.isFinite(contextualBudget) && contextualBudget >= 0;
  const correctionDetected = detectCorrectionTurn(text);
  // An explicit correction whose replacement carries no other shopping signal
  // contradicts the previous activity: inherit nothing for the activity slot.
  // Turns that refine the search (size/budget/gender/product/feature signals)
  // keep the previous activity.
  const currentHasShoppingSignal =
    current.sizes.length > 0 ||
    current.budgetPreferenceProvided ||
    current.genderPreferenceProvided ||
    (current.mentionedProductIds?.length ?? 0) > 0 ||
    current.colors.length > 0 ||
    current.requiredFeatures.length > 0 ||
    (current.excludedUseGroups?.length ?? 0) > 0 ||
    // A bare number is a potential budget/size refinement, not an activity
    // contradiction (e.g. "asdi 85" corrects the budget, keeps the activity).
    replyNumbers.length > 0;
  const correctionClearsActivity =
    correctionDetected && current.useGroups.length === 0 && !currentHasShoppingSignal;
  const activityChanged = current.useGroups.length > 0 && !current.useGroups.some((g) => previous.useGroups.includes(g));
  const selectedGenderFit = current.genderPreferenceConflicted
    ? null
    : current.genderPreferenceProvided ? current.genderFit : previous.genderFit;
  const genderPreferenceProvided = current.genderPreferenceConflicted
    ? false
    : Boolean(current.genderPreferenceProvided || previous.genderPreferenceProvided);
  const budgetPreferenceProvided = Boolean(hasContextualBudget || current.budgetPreferenceProvided || previous.budgetPreferenceProvided);
  const ageYears = current.ageYears ?? previous.ageYears ?? null;
  const comparativeReference = /\b(compare|comparison|which|aya\s+wa7ad|a5af|akhaf|better|a7san|far2|farq)\b|أي\s+واحد|مين\s+أحسن|الفرق/i.test(text);
  const secondReference = /\b(el\s*tene|eltane|the\s+second|second\s+one)\b|التاني|الثاني/i.test(text);
  const referencedIds = current.mentionedProductIds?.length
    ? current.mentionedProductIds
    : activityChanged || correctionClearsActivity
      ? []
      : previous.mentionedProductIds?.length
        ? previous.mentionedProductIds
        : secondReference && previousRecommendationProductIds[1]
          ? [previousRecommendationProductIds[1]]
          : comparativeReference
            ? previousRecommendationProductIds
            : [];
  const requiredFeatures = activityChanged
    ? [...current.requiredFeatures]
    : [...new Set([...previous.requiredFeatures, ...current.requiredFeatures])];
  const excludedFeatures = activityChanged
    ? [...current.excludedFeatures]
    : [...new Set([...previous.excludedFeatures, ...current.excludedFeatures])];
  for (const feature of current.excludedFeatures) {
    const index = requiredFeatures.indexOf(feature);
    if (index >= 0) requiredFeatures.splice(index, 1);
  }
  for (const feature of current.requiredFeatures) {
    const index = excludedFeatures.indexOf(feature);
    if (index >= 0) excludedFeatures.splice(index, 1);
  }
  const merged: CustomerConstraints = {
    ...current,
    useGroups: current.useGroups.length
      ? current.useGroups
      : correctionClearsActivity
        // Explicit correction with an unresolved replacement: the previous
        // activity is contradicted, so it must not be inherited. Profile
        // slots (size/gender/budget) below still survive.
        ? []
        : previous.useGroups.filter((group) => !current.excludedUseGroups?.includes(group)),
    excludedUseGroups: Array.from(new Set([
      ...(previous.excludedUseGroups ?? []),
      ...(current.excludedUseGroups ?? []),
    ])),
    budgetMax: hasContextualBudget
      ? contextualBudget
      : current.budgetPreferenceProvided ? current.budgetMax : previous.budgetMax,
    budgetPreferenceProvided,
    sizes: !hasContextualBudget && current.sizes.length ? current.sizes : previous.sizes,
    colors: current.colors.length ? current.colors : previous.colors,
    genderFit: selectedGenderFit,
    genderPreferenceProvided,
    genderPreferenceConflicted: current.genderPreferenceConflicted ?? false,
    ageYears,
    mentionedProductIds: referencedIds,
    isComparison: Boolean(current.isComparison || (comparativeReference && referencedIds.length > 1)),
    requiredFeatures,
    excludedFeatures,
    understanding: {
      deterministicFields: Array.from(new Set([
        ...(previous.understanding?.deterministicFields ?? []),
        ...(current.understanding?.deterministicFields ?? []),
      ])),
      semanticFields: Array.from(new Set([
        ...(previous.understanding?.semanticFields ?? []),
        ...(current.understanding?.semanticFields ?? []),
      ])),
      semanticStatus: current.understanding?.semanticStatus && current.understanding.semanticStatus !== "not_needed"
        ? current.understanding.semanticStatus
        : previous.understanding?.semanticStatus ?? "not_needed",
    },
  };
  if (hasContextualBudget) {
    merged.understanding = {
      semanticFields: merged.understanding?.semanticFields ?? [],
      semanticStatus: merged.understanding?.semanticStatus ?? "not_needed",
      deterministicFields: Array.from(new Set([
        ...(merged.understanding?.deterministicFields ?? []),
        "budgetMax",
        "budgetPreferenceProvided",
      ])),
    };
  }
  if (/\b(cheaper|arkhas|ar5as|rkhis)\b|أرخص|ارخص/i.test(text) && current.budgetMax === null && previousPrice) {
    merged.budgetMax = Math.max(0, Math.min(merged.budgetMax ?? Infinity, previousPrice - 0.01));
    merged.budgetPreferenceProvided = true;
  }
  if (/\b(any color|any colour|forget (?:the )?colou?r|ma\s+ba2a\s+yhemne\s+el\s+lon|ma\s+bihemne\s+el\s+lon)\b|اي\s+لون|أي\s+لون|ما\s+بهمني\s+اللون/i.test(text)) merged.colors = [];
  if (/\b(any color and features|forget (?:the )?preferences|bala hal preferences)\b|بلا\s+هالتفضيلات/i.test(text)) {
    merged.colors = [];
    merged.requiredFeatures = [];
    merged.excludedFeatures = [];
  }
  const finalized = finalizeRequiredProfile(merged);
  // Consecutive same-slot clarification attempts drive loop escalation.
  // Fresh slots start at 1; resolved profiles reset to 0.
  const previousPending = previous.pendingQuestion ?? null;
  const previousAttempts = previous.clarificationAttempts ?? 0;
  finalized.clarificationAttempts = finalized.pendingQuestion
    ? (finalized.pendingQuestion === previousPending ? previousAttempts + 1 : 1)
    : 0;
  return finalized;
}

export function productMatchesFeature(product: Product, feature: string): boolean {
  switch (feature) {

    case "waterproof": return false;
    case "water_resistant": return product.waterResistant === true;
    case "breathable": return product.breathable === true;
    case "cushioning": return product.cushioningLevel === "high";
    case "high_cushion": return product.cushioningLevel === "high";
    case "lightweight": return product.weightGrams !== null && product.weightGrams <= 260;
    case "flat_sole": return product.bestFor.concat(product.visualStyleTags, [product.description]).some((s) => /flat|zero.drop/i.test(s));
    default: return false;
  }
}

export interface ScoredCandidate {
  product: Product;
  score: number;
  matchReasons: string[];
}

export function filterAndRankCandidates(
  catalogue: Product[],
  constraints: CustomerConstraints
): Product[] {

  const activeProducts = catalogue.filter((p) => p.status === "active" && p.stockStatus !== "out_of_stock" && p.availableSizes.length > 0);

  const scored: ScoredCandidate[] = [];

  for (const product of activeProducts) {
    let score = 10;
    const matchReasons: string[] = [];
    const isExplicitlyMentioned = Boolean(constraints.mentionedProductIds?.includes(product.id));
    if (constraints.mentionedProductIds?.length && !isExplicitlyMentioned) continue;
    if (constraints.requiredFeatures.some((feature) => !productMatchesFeature(product, feature))) continue;
    if (constraints.excludedFeatures.some((feature) => productMatchesFeature(product, feature))) continue;
    if (constraints.colors.length && !constraints.colors.some((color) => [product.primaryColor, ...product.secondaryColors, product.approvedVisualAttributes?.primaryColor || "", ...(product.approvedVisualAttributes?.secondaryColors || [])].some((value) => value.toLowerCase().includes(color)))) continue;
    if (
      constraints.genderFit &&
      product.genderFit !== "unisex" &&
      product.genderFit !== constraints.genderFit
    ) continue;

    if (isExplicitlyMentioned) {
      score += 1000;
      matchReasons.push("Explicitly requested by customer");
    }


    if (constraints.budgetMax !== null && product.priceAmount > constraints.budgetMax) {
      continue;
    }


    if (constraints.sizes.length > 0) {
      const hasSize = constraints.sizes.some((s) => product.availableSizes.includes(s));
      if (!hasSize) {
        continue;
      }
      if (hasSize) {
        score += 25;
        matchReasons.push(`Available in EU size ${constraints.sizes.join(", ")}`);
      }
    }


    if (constraints.requiredFeatures.includes("waterproof") && !product.waterResistant) {
      continue;
    }


    if (constraints.useGroups.length > 0 && !isExplicitlyMentioned) {
      if (!constraints.useGroups.includes(product.useGroup)) {
        continue;
      }

      score += 50;
      matchReasons.push(`Engineered specifically for ${product.useGroup.replace(/_/g, " ")}`);
    } else if (constraints.useGroups.length > 0 && isExplicitlyMentioned) {
      score += 50;
      matchReasons.push(`Engineered specifically for ${product.useGroup.replace(/_/g, " ")}`);
    }


    if (constraints.requiredFeatures.includes("breathable") && product.breathable) {
      score += 15;
      matchReasons.push("High upper breathability");
    }
    if (constraints.requiredFeatures.includes("cushioning") && product.cushioningLevel === "high") {
      score += 15;
      matchReasons.push("High-stack cushioning");
    }
    if (constraints.requiredFeatures.includes("flat_sole") && (product.flexibilityLevel === "low" || product.useGroup === "training_gym")) {
      score += 20;
      matchReasons.push("Stable flat platform");
    }
    if (constraints.requiredFeatures.includes("lightweight") && product.weightGrams && product.weightGrams <= 260) {
      score += 15;
      matchReasons.push(`Lightweight chassis (${product.weightGrams}g)`);
    }


    if (constraints.colors.length > 0) {
      const colorMatch = constraints.colors.some(
        (c) =>
          product.primaryColor.toLowerCase().includes(c) ||
          product.secondaryColors.some((sc) => sc.toLowerCase().includes(c))
      );
      if (colorMatch) {
        score += 10;
        matchReasons.push("Matches requested color palette");
      }
    }

    scored.push({ product, score, matchReasons });
  }


  scored.sort((a, b) => b.score - a.score);


  return scored.slice(0, 3).map((s) => s.product);
}
