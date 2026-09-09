import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";

let cachedServerClient: SupabaseClient<Database> | null = null;
let cachedConfigCheck: boolean | null = null;


export function isSupabaseConfigured(): boolean {
  if (typeof window !== "undefined") {
    return false;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  return Boolean(
    url &&
      typeof url === "string" &&
      url.trim().startsWith("http") &&
      serviceRoleKey &&
      typeof serviceRoleKey === "string" &&
      serviceRoleKey.trim().length >= 20
  );
}


export function getSupabaseServerClient(): SupabaseClient<Database> | null {
  if (testClientOverride !== undefined) {
    return testClientOverride;
  }

  if (typeof window !== "undefined") {
    throw new Error("Supabase server client cannot be instantiated in browser context");
  }

  const isConfigured = isSupabaseConfigured();
  if (!isConfigured) {
    return null;
  }

  if (cachedServerClient && cachedConfigCheck === true) {
    return cachedServerClient;
  }

  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL)!.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();

  cachedServerClient = createClient<Database>(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  cachedConfigCheck = true;

  return cachedServerClient;
}

let testClientOverride: SupabaseClient<Database> | null | undefined = undefined;


export function setSupabaseServerClientOverrideForTesting(
  client: SupabaseClient<Database> | null | undefined
): void {
  testClientOverride = client;
}


export function resetSupabaseServerClientForTesting(): void {
  cachedServerClient = null;
  cachedConfigCheck = null;
  testClientOverride = undefined;
}
