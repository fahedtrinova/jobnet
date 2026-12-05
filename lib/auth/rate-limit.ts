import "server-only";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/db/admin";
import type { Database } from "@/lib/db/database.types";
import { requireSecretKey } from "@/lib/env/server";
import { normaliseIp, UNKNOWN_IP } from "./client-ip";

/**
 * Limits on sign-in (review S1), counted in the database by
 * public.auth_rate_limit_hit (service_role only):
 * - per number or address: 5 code sends, 5 code checks, 5 email links an hour;
 * - per IP (`*_ip`, see client-ip.ts), checked first: generous, because
 *   Jordanian mobile networks put many people behind one address (CGNAT).
 *   They stop one machine from cycling through numbers (DECISIONS 2026-12-05).
 *
 * Gap (DECISIONS): these limits sit in our server actions, so a caller that
 * talks to the Supabase Auth API directly is not counted here. Until G4 the
 * Send-SMS hook refuses every real send, so only test numbers work.
 */
export const OTP_LIMITS = {
  otp_send: { max: 5, window: "1 hour" },
  otp_verify: { max: 5, window: "1 hour" },
  /** Email sign-in link requests, per address (same Auth API gap as above). */
  email_link: { max: 5, window: "1 hour" },
  otp_send_ip: { max: 30, window: "1 hour" },
  otp_verify_ip: { max: 60, window: "1 hour" },
  email_link_ip: { max: 20, window: "1 hour" },
} as const;

export type RateLimitKind = keyof typeof OTP_LIMITS;

const E164 = /^\+[1-9]\d{6,14}$/;
/** A normalised address: lower case, no spaces, one @. */
const EMAIL = /^[^\s@A-Z]+@[^\s@A-Z]+$/;

/**
 * The database never sees the phone number: only an HMAC-SHA256 of it, keyed
 * with a server secret, so the stored keys cannot be reversed by hashing
 * every possible number. The subject is an E.164 number, a normalised email
 * address, or a client IP as normaliseIp returns it (or UNKNOWN_IP).
 */
export function rateLimitKey(subject: string, secret: string): string {
  if (!E164.test(subject) && !EMAIL.test(subject) && !isClientIp(subject))
    throw new Error("rate limit key needs an E.164 number, a normalised email or a client IP");
  if (!secret) throw new Error("rate limit key needs a secret");
  return createHmac("sha256", secret).update(subject).digest("hex");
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
  subject: string,
  deps?: RateLimitDeps,
): Promise<boolean> {
  const { client, secret } = deps ?? {
    client: createAdminClient(),
    secret: requireSecretKey(),
  };
  const { max, window } = OTP_LIMITS[kind];
  const { data, error } = await client.rpc("auth_rate_limit_hit", {
    p_key_hash: rateLimitKey(subject, secret),
    p_kind: kind,
    p_max: max,
    p_window: window,
  });
  if (error || typeof data !== "boolean")
    throw new Error("rate limit check failed");
  return data;
}

function isClientIp(subject: string): boolean {
  if (subject === UNKNOWN_IP) return true;
  if (isIP(subject) === 4) return normaliseIp(subject) === subject;
  return subject.endsWith("::/64") && normaliseIp(subject.slice(0, -3)) === subject;
}
