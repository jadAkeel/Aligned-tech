


const SENSITIVE_PATTERNS = [

  /eyJ[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}/g,

  /Bearer\s+[a-zA-Z0-9._~+/-]+=*/gi,

  /(?:key|secret|token|password)[\s:=]+(['"])?[a-zA-Z0-9_-]{20,}\1?/gi,

  /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,

  /(?:\+?961|00961)?\s*(?:[1-9]\d{6,7}|\d{2}\s*\d{6})/g,
];

export function redactSensitiveText(text: string): string {
  let cleaned = text;
  for (const pattern of SENSITIVE_PATTERNS) {
    cleaned = cleaned.replace(pattern, "[REDACTED]");
  }
  return cleaned;
}

export const logger = {
  info: (...args: unknown[]) => {
    const formatted = args.map((arg) =>
      typeof arg === "string" ? redactSensitiveText(arg) : arg
    );
    console.log(...formatted);
  },
  warn: (...args: unknown[]) => {
    const formatted = args.map((arg) =>
      typeof arg === "string" ? redactSensitiveText(arg) : arg
    );
    console.warn(...formatted);
  },
  error: (...args: unknown[]) => {
    const formatted = args.map((arg) =>
      typeof arg === "string"
        ? redactSensitiveText(arg)
        : arg instanceof Error
        ? redactSensitiveText(arg.message)
        : arg
    );
    console.error(...formatted);
  },
};
