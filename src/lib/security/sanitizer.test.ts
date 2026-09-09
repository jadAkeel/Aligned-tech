import { describe, it, expect } from "vitest";
import {
  sanitizePiiAndSecrets,
  sanitizeSessionId,
  sanitizeConversationForPublic,
} from "./sanitizer";
import type { DashboardConversation } from "@/features/dashboard/dashboard-data";

describe("Deterministic PII and Secrets Sanitizer", () => {
  describe("Email Redaction", () => {
    it("redacts standard email addresses", () => {
      const input = "Contact me at shopper.karim@gmail.com or support@store.lb for order details.";
      const result = sanitizePiiAndSecrets(input);
      expect(result).not.toContain("shopper.karim@gmail.com");
      expect(result).not.toContain("support@store.lb");
      expect(result).toContain("[REDACTED EMAIL]");
    });
  });

  describe("Phone Number Redaction", () => {
    it("redacts Lebanese phone numbers in various formats", () => {
      expect(sanitizePiiAndSecrets("Call me on +961 70 123456 please")).toBe("Call me on [REDACTED PHONE] please");
      expect(sanitizePiiAndSecrets("Rann 3ala 03123456")).toBe("Rann 3ala [REDACTED PHONE]");
      expect(sanitizePiiAndSecrets("My mobile is 71-987654")).toBe("My mobile is [REDACTED PHONE]");
      expect(sanitizePiiAndSecrets("WhatsApp: 81 445 678")).toBe("WhatsApp: [REDACTED PHONE]");
    });

    it("redacts international phone numbers", () => {
      expect(sanitizePiiAndSecrets("US line: +1 555-234-5678")).toBe("US line: [REDACTED PHONE]");
    });
  });

  describe("Tokens and Secret Keys Redaction", () => {
    it("redacts Bearer tokens", () => {
      const input = "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";
      const result = sanitizePiiAndSecrets(input);
      expect(result).not.toContain("eyJhbGciOiJIUzI1Ni");
      expect(result).toContain("[REDACTED TOKEN]");
    });

    it("redacts Gemini API keys", () => {
      const input = "GEMINI_API_KEY=AI" + "zaSyD79X11abcdefghijklmnopqrstuvwxyz1";
      const result = sanitizePiiAndSecrets(input);
      expect(result).not.toContain("AIzaSyD79X11");
      expect(result).toContain("[REDACTED SECRET]");
    });

    it("redacts Supabase service keys", () => {
      const input = "SUPABASE_KEY=sb" + "p_9876543210abcdefghijklmnop";
      const result = sanitizePiiAndSecrets(input);
      expect(result).not.toContain("sbp_9876543210");
      expect(result).toContain("[REDACTED SECRET]");
    });

    it("redacts generic password and secret assignments", () => {
      const input = "api_key: 'supersecrettoken123456'";
      const result = sanitizePiiAndSecrets(input);
      expect(result).not.toContain("supersecrettoken123456");
      expect(result).toContain("[REDACTED SECRET]");
    });
  });

  describe("Address & Location Redaction", () => {
    it("redacts street and building addresses in English and Arabic", () => {
      expect(sanitizePiiAndSecrets("Deliver to Street 14, Hamra")).toContain("[REDACTED ADDRESS]");
      expect(sanitizePiiAndSecrets("Bldg 4, Floor 2, Mar Mikhael")).toContain("[REDACTED ADDRESS]");
      expect(sanitizePiiAndSecrets("el 3enwan: شارع الحمرا بناية النور")).toContain("[REDACTED ADDRESS]");
    });
  });

  describe("Internal System Prompt Leakage Redaction", () => {
    it("redacts internal system prompt instructions if echoed", () => {
      const input = "Assistant says: You are KicksGuide's AI sneaker recommendation specialist. Always quote exact catalogue prices.";
      const result = sanitizePiiAndSecrets(input);
      expect(result).not.toContain("You are KicksGuide's AI sneaker recommendation specialist");
      expect(result).toContain("[REDACTED PROMPT]");
    });
  });

  describe("Session ID Masking", () => {
    it("anonymizes UUID session IDs", () => {
      const uuid = "3412a2e9-20ce-49c3-b6a1-cfbc8134cb90";
      const masked = sanitizeSessionId(uuid);
      expect(masked).toBe("sess_anon_3412a2e9");
      expect(masked).not.toContain("cfbc8134cb90");
    });

    it("masks user-based session prefixes", () => {
      expect(sanitizeSessionId("sess_usr_9812")).toBe("sess_anon_9812");
    });
  });

  describe("Full Conversation Sanitization", () => {
    it("removes internal QA prefixes from public reviewer titles", () => {
      const sanitized = sanitizeConversationForPublic({
        id: "conv-qa",
        sessionId: "sess-qa",
        title: "QA-NATURAL-CHAT-20260908 baddi gym sneaker size 42",
        customerLanguage: "arabizi",
        status: "completed",
        createdAt: "2026-09-08 10:00",
        messageCount: 2,
        averageAccuracy: 100,
        averageHallucinationRisk: 0,
        flagCount: 0,
        messages: [],
      });

      expect(sanitized.title).toBe("baddi gym sneaker size 42");
    });

    it("recursively sanitizes entire conversation while preserving metrics", () => {
      const mockConv: DashboardConversation = {
        id: "conv-1",
        sessionId: "3412a2e9-20ce-49c3-b6a1-cfbc8134cb90",
        title: "Session for user@gmail.com on Street 5",
        customerLanguage: "arabizi",
        status: "completed",
        createdAt: "2026-09-08 10:00",
        messageCount: 1,
        averageAccuracy: 95,
        averageHallucinationRisk: 5,
        flagCount: 0,
        messages: [
          {
            id: "msg-1",
            sender: "customer",
            timestamp: "10:00",
            text: "Hi, call me at +961 70 112233 if in stock, my email is karim@shoes.com",
            scriptDir: "ltr",
            whyThisFits: "Customer at Street 5 requested size 42",
            tradeoffs: ["Budget $120 exceeds secret AI" + "zaSyD79X11abcdefghijklmnopqrstuvwxyz1"],
            verifiedClaims: [
              {
                field: "priceAmount",
                claimText: "Price for user@gmail.com is $120",
                verdict: "supported",
              },
            ],
            evaluation: {
              accuracy: 95,
              hallucinationRisk: 5,
              blocked: false,
              shouldRegenerate: false,
              promptVersion: "v1.0",
              evaluatorModel: "gemini-3.6-flash",
              components: {
                grounding: 1,
                constraintFit: 1,
                completeness: 1,
                unsupportedRatio: 0,
                contradictionRatio: 0,
                criticalPenalty: 0,
              },
              claims: [],
            },
          },
        ],
      };

      const sanitized = sanitizeConversationForPublic(mockConv);


      expect(sanitized.sessionId).toBe("sess_anon_3412a2e9");


      expect(sanitized.title).not.toContain("user@gmail.com");
      expect(sanitized.title).toContain("[REDACTED EMAIL]");
      expect(sanitized.title).toContain("[REDACTED ADDRESS]");


      expect(sanitized.messages[0].text).not.toContain("+961 70 112233");
      expect(sanitized.messages[0].text).not.toContain("karim@shoes.com");
      expect(sanitized.messages[0].text).toContain("[REDACTED PHONE]");
      expect(sanitized.messages[0].text).toContain("[REDACTED EMAIL]");


      expect(sanitized.messages[0].whyThisFits).toContain("[REDACTED ADDRESS]");
      expect(sanitized.messages[0].tradeoffs?.[0]).toContain("[REDACTED SECRET]");


      expect(sanitized.messages[0].verifiedClaims?.[0].claimText).toContain("[REDACTED EMAIL]");


      expect(sanitized.averageAccuracy).toBe(95);
      expect(sanitized.averageHallucinationRisk).toBe(5);
      expect(sanitized.messages[0].evaluation?.accuracy).toBe(95);
    });
  });
});
