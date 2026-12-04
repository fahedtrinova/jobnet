import "server-only";
import { createHmac } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/db/admin";
import type { Database } from "@/lib/db/database.types";
import { requireSecretKey } from "@/lib/env/server";

/**
 * Per-number limits on phone OTP (S1): at most 5 code sends and 5 code
 * checks per number per hour. Counted in the database by
 * public.auth_rate_limit_hit (service_role only).
 *
 * Gap (DECISIONS): these limits sit in our server actions, so a caller that
 * talks to the Supabase Auth API directly is not counted here. Until G4 the
 * Send-SMS hook refuses every real send, so only test numbers work.
 */
export const OTP_LIMITS = {
  otp_send: { max: 5, window: "1 hour" },
  otp_verify: { max: 5, window: "1 hour" },
} as const;

export type RateLimitKind = keyof typeof OTP_LIMITS;

const E164 = /^\+[1-9]\d{6,14}$/;

/**
 * The database never sees the phone number: only an HMAC-SHA256 of it, keyed
 * with a server secret, so the stored keys cannot be reversed by hashing
 * every possible number.
 */
export function rateLimitKey(phoneE164: string, secret: string): string {
  if (!E164.test(phoneE164))
    throw new Error("rate limit key needs an E.164 phone number");
  if (!secret) throw new Error("rate limit key needs a secret");
  return createHmac("sha256", secret).update(phoneE164).digest("hex");
}

export type RateLimitDeps = {
  client: Pick<SupabaseClient<Database>, "rpc">;
  secret: string;
};

/**
 * Records one attempt and returns true, or returns false when the number is
 * over its limit (nothing recorded). Throws if the check itself fails, so
 * callers fail closed.
 */
export async function hitRateLimit(
  kind: RateLimitKind,
  phoneE164: string,
  deps?: RateLimitDeps,
): Promise<boolean> {
  const { client, secret } = deps ?? {
    client: createAdminClient(),
    secret: requireSecretKey(),
  };
  const { max, window } = OTP_LIMITS[kind];
  const { data, error } = await client.rpc("auth_rate_limit_hit", {
    p_key_hash: rateLimitKey(phoneE164, secret),
    p_kind: kind,
    p_max: max,
    p_window: window,
  });
  if (error || typeof data !== "boolean")
    throw new Error("rate limit check failed");
  return data;
}
