import type { DashboardConversation } from "@/features/dashboard/dashboard-data";
import type { ChatMessageItem } from "@/features/chat/components/chat-data";


const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/gi;


const LEBANESE_PHONE_REGEX = /(?:\+961[\s.-]?(?:[1-9]|70|71|76|78|79|81)|0[1-9]|70|71|76|78|79|81)[\s.-]?[0-9]{3}[\s.-]?[0-9]{3,4}\b/g;
const INTL_PHONE_REGEX = /(?:\+[1-9]\d{0,2}[\s.-]?)?\(?\d{3,4}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g;


const BEARER_TOKEN_REGEX = /bearer\s+[A-Za-z0-9._~+/-]{15,}=*/gi;
const JWT_TOKEN_REGEX = /ey[A-Za-z0-9-_=]{10,}\.ey[A-Za-z0-9-_=]{10,}\.?[A-Za-z0-9-_.+/=]*/g;


const GEMINI_KEY_REGEX = /AIza[0-9A-Za-z-_]{35}/g;
const SUPABASE_KEY_REGEX = /sbp_[a-zA-Z0-9]{20,}/g;
const GENERIC_SECRET_REGEX = /(?:api[_-]?key|api[_-]?secret|auth[_-]?token|password|client[_-]?secret)\s*[:=]\s*['"]?[A-Za-z0-9-_.~]{8,}['"]?/gi;


const ADDRESS_REGEX = /(?:^|\s|\b)(?:street|st\.|avenue|ave\.|boulevard|blvd\.|bldg\.|building|apt\.|apartment|floor|شارع|بناية|طابق)\s+[a-zA-Z0-9\u0600-\u06FF\s,.-]{1,40}/gi;


const SYSTEM_PROMPT_MARKERS = [
  /You are KicksGuide(?:'s)? AI sneaker recommendation specialist/gi,
  /Strict and always enforced\. Unsafe or unsupported/gi,
  /Always quote exact catalogue prices/gi,
  /Never make medical, injury-prevention, or guaranteed-fit claims/gi,
  /\[PROTECTED - Owner sign-in required\]/gi,
];


export function sanitizePiiAndSecrets(text: string | null | undefined): string {
  if (!text) return "";

  let sanitized = text;


  sanitized = sanitized.replace(BEARER_TOKEN_REGEX, "[REDACTED TOKEN]");
  sanitized = sanitized.replace(JWT_TOKEN_REGEX, "[REDACTED TOKEN]");
  sanitized = sanitized.replace(GEMINI_KEY_REGEX, "[REDACTED SECRET]");
  sanitized = sanitized.replace(SUPABASE_KEY_REGEX, "[REDACTED SECRET]");
  sanitized = sanitized.replace(GENERIC_SECRET_REGEX, "[REDACTED SECRET]");


  sanitized = sanitized.replace(EMAIL_REGEX, "[REDACTED EMAIL]");


  sanitized = sanitized.replace(INTL_PHONE_REGEX, "[REDACTED PHONE]");
  sanitized = sanitized.replace(LEBANESE_PHONE_REGEX, "[REDACTED PHONE]");


  sanitized = sanitized.replace(ADDRESS_REGEX, (match) => {

    const leading = match.startsWith(" ") ? " " : "";
    return `${leading}[REDACTED ADDRESS]`;
  });


  for (const marker of SYSTEM_PROMPT_MARKERS) {
    sanitized = sanitized.replace(marker, "[REDACTED PROMPT]");
  }

  return sanitized;
}


export function sanitizeSessionId(sessionId: string | null | undefined): string {
  if (!sessionId) return "sess_anon_0000";


  const uuidMatch = sessionId.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  if (uuidMatch) {
    return `sess_anon_${uuidMatch[0].slice(0, 8)}`;
  }


  if (sessionId.startsWith("sess_usr_")) {
    return `sess_anon_${sessionId.slice(9)}`;
  }

  return `sess_anon_${sessionId.slice(0, 8)}`;
}


export function sanitizeChatMessage(message: ChatMessageItem): ChatMessageItem {
  return {
    ...message,
    text: sanitizePiiAndSecrets(message.text),
    whyThisFits: message.whyThisFits ? sanitizePiiAndSecrets(message.whyThisFits) : undefined,
    tradeoffs: message.tradeoffs ? message.tradeoffs.map((t) => sanitizePiiAndSecrets(t)) : undefined,
    verifiedClaims: message.verifiedClaims
      ? message.verifiedClaims.map((claim) => ({
          ...claim,
          claimText: sanitizePiiAndSecrets(claim.claimText),
        }))
      : undefined,
  };
}


export function sanitizeConversationForPublic(
  conv: DashboardConversation
): DashboardConversation {
  const reviewerTitle = conv.title.replace(/^QA-[A-Z-]+-\d{8}\s*/i, "").trim();
  return {
    ...conv,
    title: sanitizePiiAndSecrets(reviewerTitle || "Shared concierge session"),
    sessionId: sanitizeSessionId(conv.sessionId),
    messages: conv.messages.map(sanitizeChatMessage),
  };
}
