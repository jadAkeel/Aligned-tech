import { createHmac, timingSafeEqual } from "node:crypto";

function getCapabilitySecret(): string {
  const secret = process.env.REPORT_TOKEN_SECRET?.trim();
  if (!secret || secret.length < 32) throw new Error("Report access is not configured");
  return secret;
}


export function issueReportCapability(conversationId: string): string {
  const timestamp = Date.now();
  const payload = `${conversationId}:${timestamp}`;
  const hmac = createHmac("sha256", getCapabilitySecret()).update(payload).digest("hex");
  return `${payload}:${hmac}`;
}


export function verifyReportCapability(
  capabilityToken: unknown,
  conversationId: string,
  maxAgeMs = 48 * 60 * 60 * 1000
): boolean {
  if (typeof capabilityToken !== "string" || !capabilityToken.trim()) {
    return false;
  }

  const parts = capabilityToken.trim().split(":");
  if (parts.length !== 3) {
    return false;
  }

  const [tokenConvId, timestampStr, signature] = parts;
  if (tokenConvId !== conversationId) {
    return false;
  }

  if (!/^\d+$/.test(timestampStr) || !/^[a-f0-9]{64}$/.test(signature)) return false;
  const timestamp = Number(timestampStr);
  if (
    Number.isNaN(timestamp) ||
    timestamp <= 0 ||
    Date.now() - timestamp > maxAgeMs ||
    timestamp > Date.now() + 60_000
  ) {
    return false;
  }

  const payload = `${tokenConvId}:${timestampStr}`;
  try {
    const expectedHmac = createHmac("sha256", getCapabilitySecret()).update(payload).digest("hex");
    return timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(expectedHmac, "hex"));
  } catch {
    return false;
  }
}
