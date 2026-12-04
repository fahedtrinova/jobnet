import { z } from "zod";

/** Trimmed, lower-cased email, or null if it isn't a plausible address. */
export function normaliseEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  if (email.length > 254) return null;
  return z.email().safeParse(email).success ? email : null;
}

/** Link types the confirm route accepts (Auth's email OTP types we issue). */
export const CONFIRM_TYPES = ["magiclink", "invite"] as const;
export type ConfirmType = (typeof CONFIRM_TYPES)[number];

export function isConfirmType(v: unknown): v is ConfirmType {
  return typeof v === "string" && (CONFIRM_TYPES as readonly string[]).includes(v);
}

/** Auth's hashed tokens are hex; refuse anything else before calling Auth. */
export function isTokenHash(v: unknown): v is string {
  return typeof v === "string" && /^[0-9a-f]{20,128}$/i.test(v);
}

/**
 * The page an email link opens. It does not sign in by itself: the visitor
 * presses Continue, which POSTs to /api/auth/confirm. Mail scanners fetch
 * links with GET, and would otherwise use up the one-time token.
 */
export function confirmPageUrl(siteUrl: string, locale: string, tokenHash: string, type: ConfirmType): string {
  const url = new URL(`/${locale}/sign-in/confirm`, siteUrl);
  url.searchParams.set("token_hash", tokenHash);
  url.searchParams.set("type", type);
  return url.toString();
}
