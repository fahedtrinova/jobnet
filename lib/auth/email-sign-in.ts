import { confirmPageUrl, normaliseEmail } from "./email";
import type { RateLimitKind } from "./rate-limit";

/**
 * Email sign-in for admins and employer members: a one-time link, by email.
 * Pure logic with dependencies passed in; the server action wires in Supabase.
 *
 * - Only active admins and employer members get a link. Seekers sign in by
 *   phone, and Auth's generateLink would create an account for an unknown
 *   address, so nobody else is sent one.
 * - The answer is the same whether or not the address has an account (no
 *   enumeration), and the link is never shown on screen.
 */
export type EmailSignInError = "invalid_email" | "too_many" | "unavailable";

export type EmailSignInState = { typed?: string; error?: EmailSignInError; sent?: boolean };

export type StaffLookup = { role: "seeker" | "employer_member" | "admin" | null; status: string | null } | null;

export type EmailSignInDeps = {
  /** Subject: the address, or the client IP for the `*_ip` kind. */
  hitRateLimit: (kind: RateLimitKind, subject: string) => Promise<boolean>;
  /** The visitor's IP (clientIp), checked before the address. */
  ip: string;
  findUser: (email: string) => Promise<StaffLookup>;
  /** Auth admin generateLink (magiclink): the hashed token, or null on failure. */
  generateLink: (email: string) => Promise<string | null>;
  sendEmail: (email: { to: string; subject: string; text: string }) => Promise<unknown>;
  siteUrl: string;
  /** Email wording in the visitor's language. */
  message: (url: string) => { subject: string; text: string };
};

export const initialEmailSignInState: EmailSignInState = {};

export async function emailSignInStep(
  rawEmail: string,
  locale: string,
  deps: EmailSignInDeps,
): Promise<EmailSignInState> {
  const email = normaliseEmail(rawEmail);
  if (!email) return { typed: rawEmail, error: "invalid_email" };

  try {
    if (!(await deps.hitRateLimit("email_link_ip", deps.ip)) || !(await deps.hitRateLimit("email_link", email)))
      return { typed: rawEmail, error: "too_many" };

    const user = await deps.findUser(email);
    const isStaff = user?.status === "active" && (user.role === "admin" || user.role === "employer_member");
    if (isStaff) {
      const tokenHash = await deps.generateLink(email);
      if (!tokenHash) return { typed: rawEmail, error: "unavailable" };
      const url = confirmPageUrl(deps.siteUrl, locale, tokenHash, "magiclink");
      await deps.sendEmail({ to: email, ...deps.message(url) });
    }
  } catch {
    return { typed: rawEmail, error: "unavailable" };
  }
  return { sent: true };
}
