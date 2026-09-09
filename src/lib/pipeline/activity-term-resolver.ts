import type { UseGroup } from "@/lib/domain";

export type ActivityMatchKind = "exact" | "prefix" | "fuzzy" | "ambiguous" | "none";
export type ActivityConfidence = "high" | "medium";

export interface ActivityCandidate {
  useGroup: UseGroup;
  matchedToken: string;
}

export interface ActivityResolution {
  kind: ActivityMatchKind;
  useGroup: UseGroup | null;
  matchedToken: string | null;
  confidence: ActivityConfidence | null;
  candidates: ActivityCandidate[];
}

export interface ActivityResolverContext {
  /** Current message carries footwear/size/budget/gender/product signals. */
  sneakerContext: boolean;
  /** Previous turn was waiting for the activity slot. */
  pendingUseGroup: boolean;
  /** An active sneaker conversation already established an activity. */
  conversationHasUse?: boolean;
}

const NO_RESOLUTION: ActivityResolution = {
  kind: "none",
  useGroup: null,
  matchedToken: null,
  confidence: null,
  candidates: [],
};

/**
 * Attached Lebanese prepositions/articles. A prefix is only stripped when the
 * remainder is a known exact activity term (e.g. `lltrail` -> `trail`).
 * Longest prefixes are tried first so `lal` wins over `l`.
 */
const ATTACHED_PREFIXES = ["lal", "lil", "ll", "la", "li", "el", "l"] as const;

/** Minimum token length for bounded fuzzy matching. */
const MIN_FUZZY_TOKEN_LENGTH = 5;

/** Maximum Damerau-Levenshtein distance (single error or adjacent transposition). */
const MAX_FUZZY_DISTANCE = 1;

/**
 * Real English words within one edit of an activity term. These are never
 * assigned silently; at most they trigger a targeted confirmation.
 */
const COMMON_WORD_COLLISIONS = new Set(["trial", "state", "biking", "waking"]);

const FREE_TRIAL_PATTERN = /\bfree\s+trials?\b/i;
const RUNNING_LATE_PATTERN = /\brunning\s+(late|behind)\b/i;

function normalizeTokenText(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه");
}

function latinTokens(input: string): string[] {
  return normalizeTokenText(input).match(/[a-z0-9]+/g) ?? [];
}

/**
 * Canonical sneaker-activity vocabulary. Single source of truth shared with
 * the constraint extractor (re-exported from `candidate-retriever`).
 * Kept here so the resolver has no import cycle with the extractor.
 */
export const USE_GROUP_KEYWORDS: Record<UseGroup, string[]> = {
  road_running: ["run", "running", "runner", "raked", "rakd", "reked", "rkud", "rkod", "10k", "5k", "marathon", "tempo", "asphalt", "ركض", "للركض", "جري"],
  walking: ["walk", "walking", "mashy", "mashi", "mashe", "mashye", "llmashi", "lalmashi", "commute", "daily commute", "مشي", "للمشي", "يومي"],
  training_gym: ["gym", "strength training", "cross training", "squat", "squats", "deadlift", "lift", "lifting", "hiit", "workout", "weights", "حديد", "نادي", "تمارين"],
  lifestyle_casual: ["lifestyle", "casual", "white sneaker", "streetwear", "ستايل", "كاجوال"],
  trail_outdoor: ["trail", "hiking", "mountain", "outdoor", "chouf", "cedars", "jabal", "تسلق", "طبيعة", "جبل"],
  court_basketball: ["court", "basketball", "hoops", "hardwood", "ankle support", "كرة سلة", "باسكت"],
  skate_retro: ["skate", "skating", "board", "retro", "gum sole", "90s", "vintage", "تزلج"],
};

const SINGLE_TOKEN_VOCABULARY: ReadonlyMap<string, UseGroup> = (() => {
  const vocabulary = new Map<string, UseGroup>();
  for (const [group, keywords] of Object.entries(USE_GROUP_KEYWORDS) as [UseGroup, string[]][]) {
    for (const keyword of keywords) {
      const token = normalizeTokenText(keyword).trim();
      // Only single latin tokens participate in prefix/fuzzy resolution.
      // Multi-word phrases and Arabic-script terms keep their existing
      // exact-phrase handling in the constraint extractor.
      if (/^[a-z0-9]+$/.test(token) && !vocabulary.has(token)) {
        vocabulary.set(token, group);
      }
    }
  }
  return vocabulary;
})();

/**
 * Bounded Damerau-Levenshtein distance with early exit above maxDistance.
 * Handles substitution, insertion, deletion, and adjacent transposition.
 */
function boundedEditDistance(a: string, b: string, maxDistance: number): number {
  if (a === b) return 0;
  const lengthDiff = Math.abs(a.length - b.length);
  if (lengthDiff > maxDistance) return maxDistance + 1;

  const rows = a.length + 1;
  const cols = b.length + 1;
  const matrix: number[][] = Array.from({ length: rows }, (_, i) => {
    const row = new Array<number>(cols).fill(0);
    row[0] = i;
    return row;
  });
  for (let j = 1; j < cols; j += 1) matrix[0]![j] = j;

  let previousRow = matrix[0]!;
  for (let i = 1; i < rows; i += 1) {
    const row = matrix[i]!;
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(
        row[j - 1]! + 1,
        previousRow[j]! + 1,
        previousRow[j - 1]! + cost,
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        row[j] = Math.min(row[j]!, matrix[i - 2]![j - 2]! + 1);
      }
    }
    previousRow = row;
  }
  return matrix[a.length]![b.length]!;
}

function stripAttachedPrefix(token: string): string | null {
  for (const prefix of ATTACHED_PREFIXES) {
    if (
      token.length > prefix.length + 2 &&
      token.startsWith(prefix) &&
      SINGLE_TOKEN_VOCABULARY.has(token.slice(prefix.length))
    ) {
      return token.slice(prefix.length);
    }
  }
  return null;
}

interface TokenHit {
  useGroup: UseGroup;
  matchedToken: string;
  kind: Exclude<ActivityMatchKind, "ambiguous" | "none">;
  confidence: ActivityConfidence;
}

/**
 * Centralized sneaker-activity term resolver.
 *
 * - Exact known terms always resolve (status quo, ungated) except for
 *   documented idiom collisions (`free trial`, `running late`) outside
 *   sneaker context.
 * - Attached Lebanese prefixes and bounded single-edit typos only resolve
 *   inside sneaker context or while the activity question is pending.
 * - Real-word collisions and multi-group matches never assign silently.
 * - Product IDs, prices, sizes, security terms, and off-topic content are
 *   never touched: the vocabulary is a closed activity list.
 */
export function resolveActivityTerm(
  input: string,
  context: ActivityResolverContext,
): ActivityResolution {
  const tokens = latinTokens(input);
  if (tokens.length === 0) return NO_RESOLUTION;

  const gated = context.sneakerContext || context.pendingUseGroup || context.conversationHasUse === true;
  const suppressIdioms = !gated;
  const freeTrial = FREE_TRIAL_PATTERN.test(input);
  const runningLate = RUNNING_LATE_PATTERN.test(input);

  const hits: TokenHit[] = [];
  for (const token of tokens) {
    const exactGroup = SINGLE_TOKEN_VOCABULARY.get(token);
    if (exactGroup) {
      if (suppressIdioms) {
        if (token === "trial" && freeTrial) continue;
        if (token === "trials" && freeTrial) continue;
        if (token === "running" && runningLate) continue;
      }
      hits.push({ useGroup: exactGroup, matchedToken: token, kind: "exact", confidence: "high" });
      continue;
    }
    if (!gated) continue;

    if (freeTrial && (token === "trial" || token === "trials")) continue;
    const stripped = stripAttachedPrefix(token);
    if (stripped) {
      const group = SINGLE_TOKEN_VOCABULARY.get(stripped);
      if (group) {
        hits.push({ useGroup: group, matchedToken: token, kind: "prefix", confidence: "high" });
        continue;
      }
    }

    if (token.length < MIN_FUZZY_TOKEN_LENGTH) continue;
    let bestDistance = MAX_FUZZY_DISTANCE + 1;
    for (const term of SINGLE_TOKEN_VOCABULARY.keys()) {
      const distance = boundedEditDistance(token, term, MAX_FUZZY_DISTANCE);
      if (distance < bestDistance) bestDistance = distance;
    }
    if (bestDistance > MAX_FUZZY_DISTANCE) continue;
    // All groups sharing the best distance for this token.
    const groupsAtBest = new Set<UseGroup>();
    let representative: UseGroup | null = null;
    for (const [term, group] of SINGLE_TOKEN_VOCABULARY) {
      if (boundedEditDistance(token, term, MAX_FUZZY_DISTANCE) === bestDistance) {
        groupsAtBest.add(group);
        representative ??= group;
      }
    }
    if (!representative) continue;
    if (groupsAtBest.size > 1) {
      return {
        kind: "ambiguous",
        useGroup: null,
        matchedToken: token,
        confidence: null,
        candidates: [...groupsAtBest].map((useGroup) => ({ useGroup, matchedToken: token })),
      };
    }
    if (COMMON_WORD_COLLISIONS.has(token)) {
      hits.push({ useGroup: representative, matchedToken: token, kind: "fuzzy", confidence: "medium" });
      continue;
    }
    hits.push({ useGroup: representative, matchedToken: token, kind: "fuzzy", confidence: "high" });
  }

  if (hits.length === 0) return NO_RESOLUTION;

  const groups = new Set(hits.map((hit) => hit.useGroup));
  if (groups.size > 1) {
    const candidates: ActivityCandidate[] = [];
    for (const hit of hits) {
      if (!candidates.some((candidate) => candidate.useGroup === hit.useGroup)) {
        candidates.push({ useGroup: hit.useGroup, matchedToken: hit.matchedToken });
      }
    }
    return { kind: "ambiguous", useGroup: null, matchedToken: null, confidence: null, candidates };
  }

  const rank = { exact: 0, prefix: 1, fuzzy: 2 } as const;
  const best = hits.slice().sort((a, b) => rank[a.kind] - rank[b.kind])[0]!;
  return {
    kind: best.kind,
    useGroup: best.useGroup,
    matchedToken: best.matchedToken,
    confidence: best.confidence,
    candidates: [{ useGroup: best.useGroup, matchedToken: best.matchedToken }],
  };
}
