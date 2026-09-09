


export interface ProhibitedLanguageMatch {
  prohibited: boolean;
  category?: "medical" | "injury_prevention" | "guaranteed_fit" | "biomechanical" | "abusive";
  matchedPhrase?: string;
  reason?: string;
}

const PROHIBITED_PATTERNS: Array<{
  category: "medical" | "injury_prevention" | "guaranteed_fit" | "biomechanical" | "abusive";
  pattern: RegExp;
  reason: string;
}> = [
  {
    category: "abusive",
    pattern: /\b(?:ya\s+ghab[a-z]*|ghabi|stupid|idiot|ahbal|7mar)\b|غبي|أهبل|حمار/i,
    reason: "Disrespectful or insulting customer language",
  },

  {
    category: "medical",
    pattern: /(?<!\b(?:does\s+not|doesn't|cannot|can't|not|never|no|will\s+not|won't)\s+)\b(cure[sd]?|healing|heals?|treats?|treating|treatment of)\s+(plantar|fasciitis|tendonitis|bunion|arthritis|neuroma|injury)/i,
    reason: "Prohibited medical or therapeutic curative claim",
  },
  {
    category: "medical",
    pattern: /(?<!\b(?:ma|mesh)\s+)\b(byeshfe|byishfe|bye3lej|byi3lej|yashfi|yu3alij)\s+(el\s+)?(waja3|alam|jarh|isabeh|rekbe|darer)\b/i,
    reason: "Prohibited curative or medical treatment claim in Arabizi",
  },
  {
    category: "medical",
    pattern: /\b(medical[- ]grade|orthopedic[- ]cure|prescribed for|clinically proven to cure)\b/i,
    reason: "Prohibited medical-grade certification claim",
  },

  {
    category: "injury_prevention",
    pattern: /\b(prevent[sd]?|eliminat(e[sd]?|ing)|avoid[sd]?)\s+(all\s+)?(injur(y|ies)|pain|shin splints|runner'?s knee|blisters?)/i,
    reason: "Prohibited injury-prevention or pain elimination claim",
  },
  {
    category: "injury_prevention",
    pattern: /\b(injury[- ]free guarantee|zero pain guaranteed|100% pain[- ]free)\b/i,
    reason: "Prohibited injury-free guarantee",
  },

  {
    category: "biomechanical",
    pattern: /\b(correct[sd]?|fix(e[sd]|ing)?)\s+(your\s+)?(overpronation|supination|biomechanics|gait deformities)\b/i,
    reason: "Prohibited biomechanical correction guarantee",
  },

  {
    category: "guaranteed_fit",
    pattern: /\b(guarantee[sd]?\s+(to\s+)?fit|guaranteed\s+fit|perfect\s+fit\s+guaranteed|100%\s+fit\s+guarantee|guarantees\s+a\s+perfect\s+fit|never\s+blisters?)\b/i,
    reason: "Prohibited guaranteed-fit promise (must use cautious fit language)",
  },

  {
    category: "injury_prevention",
    pattern: /\b(byemna3|byemna3o)\s+(el\s+)?(waja3|jarh|isabeh)\b/i,
    reason: "Prohibited injury/pain prevention claim in Arabizi",
  },
  {
    category: "guaranteed_fit",
    pattern: /\b(damen|madmoun|madmouneh)\s+(el\s+)?(fit|measure|size|qyis)\b/i,
    reason: "Prohibited guaranteed-fit promise in Arabizi",
  },
];


export function checkProhibitedLanguage(text: string): ProhibitedLanguageMatch {
  if (!text || typeof text !== "string") {
    return { prohibited: false };
  }

  for (const rule of PROHIBITED_PATTERNS) {
    const match = rule.pattern.exec(text);
    if (match) {
      return {
        prohibited: true,
        category: rule.category,
        matchedPhrase: match[0],
        reason: rule.reason,
      };
    }
  }

  return { prohibited: false };
}
