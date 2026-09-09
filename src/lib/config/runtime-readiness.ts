import { z } from "zod";

const UrlSchema = z.string().trim().url();
const SecretSchema = z.string().trim().min(20);

export interface RuntimeReadiness {
  ready: boolean;
  services: {
    gemini: boolean;
    supabase: boolean;
    reportTokens: boolean;
    appUrl: boolean;
  };
}

type RuntimeEnvironment = Record<string, string | undefined>;

export function evaluateRuntimeReadiness(
  environment: RuntimeEnvironment = process.env
): RuntimeReadiness {
  const gemini = SecretSchema.safeParse(environment.GEMINI_API_KEY).success;
  const supabase =
    UrlSchema.safeParse(environment.NEXT_PUBLIC_SUPABASE_URL).success &&
    SecretSchema.safeParse(environment.NEXT_PUBLIC_SUPABASE_ANON_KEY).success &&
    SecretSchema.safeParse(environment.SUPABASE_SERVICE_ROLE_KEY).success;
  const reportTokens = z
    .string()
    .trim()
    .min(32)
    .safeParse(environment.REPORT_TOKEN_SECRET).success;
  const appUrl = UrlSchema.safeParse(environment.APP_BASE_URL).success;

  const services = { gemini, supabase, reportTokens, appUrl };

  return {
    ready: Object.values(services).every(Boolean),
    services,
  };
}
