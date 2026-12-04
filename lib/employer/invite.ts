import { confirmPageUrl, normaliseEmail } from "@/lib/auth/email";

/**
 * E1: invite someone by email to join an employer's team (admin inviting an
 * owner, or a member inviting a teammate). Pure logic with dependencies
 * passed in; the server actions wire in Supabase and check who is asking.
 *
 * Steps: refuse an address that already has an account, refuse a full team,
 * create the account with an invite link (Auth admin generateLink 'invite'),
 * attach it to the employer (public.admin_attach_member), then deliver the
 * link. If attaching or delivering fails, the new account is deleted again,
 * so a failed invite leaves nothing behind.
 *
 * Delivery: by email when the email switch is on. While it is off, the link
 * is handed back to the inviter only where `showLinkWhenEmailOff` is set
 * (never in production); otherwise the invite fails.
 */
export const TEAM_LIMIT = 3;

export type InviteError = "invalid_email" | "exists" | "team_full" | "has_owner" | "email_off" | "unavailable";

export type InviteState = {
  typed?: string;
  error?: InviteError;
  /** The address invited, on success. */
  invited?: string;
  /** The invite link, only when email is off and showing it is allowed. */
  link?: string;
};

export type InviteDeps = {
  /** True if Auth already has an account with this address. */
  accountExists: (email: string) => Promise<boolean>;
  /** Members the employer has now, and whether one of them is the owner. */
  team: () => Promise<{ size: number; hasOwner: boolean }>;
  /** Creates the account and its invite link; null on failure. */
  generateInvite: (email: string) => Promise<{ userId: string; tokenHash: string } | null>;
  /** Attaches the new account to the employer; throws on failure. */
  attach: (userId: string, email: string) => Promise<void>;
  deleteUser: (userId: string) => Promise<unknown>;
  sendEmail: (email: { to: string; subject: string; text: string }) => Promise<{ status: "sent" | "disabled" }>;
  showLinkWhenEmailOff: boolean;
  siteUrl: string;
  /** Email wording, in the inviter's language. */
  message: (url: string) => { subject: string; text: string };
};

export const initialInviteState: InviteState = {};

export async function inviteStep(
  rawEmail: string,
  role: "owner" | "member",
  locale: string,
  deps: InviteDeps,
): Promise<InviteState> {
  const email = normaliseEmail(rawEmail);
  if (!email) return { typed: rawEmail, error: "invalid_email" };

  let userId: string | null = null;
  try {
    if (await deps.accountExists(email)) return { typed: rawEmail, error: "exists" };

    const team = await deps.team();
    if (team.size >= TEAM_LIMIT) return { typed: rawEmail, error: "team_full" };
    if (role === "owner" && team.hasOwner) return { typed: rawEmail, error: "has_owner" };

    const invite = await deps.generateInvite(email);
    if (!invite) return { typed: rawEmail, error: "unavailable" };
    userId = invite.userId;

    await deps.attach(userId, email);

    const url = confirmPageUrl(deps.siteUrl, locale, invite.tokenHash, "invite");
    const sent = await deps.sendEmail({ to: email, ...deps.message(url) });
    if (sent.status === "sent") return { invited: email };
    if (deps.showLinkWhenEmailOff) return { invited: email, link: url };

    await deps.deleteUser(userId);
    return { typed: rawEmail, error: "email_off" };
  } catch {
    if (userId) await deps.deleteUser(userId).catch(() => undefined);
    return { typed: rawEmail, error: "unavailable" };
  }
}
