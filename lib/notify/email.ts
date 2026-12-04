import "server-only";
import { serverEnv } from "@/lib/env/server";

/**
 * The one way the app sends email. Off unless NOTIFY_EMAIL_ENABLED is true
 * (brief section 7). No provider is wired yet: choosing one (D8) is a paid
 * service, so it waits for gate G2. Until then, turning the switch on fails
 * loudly instead of pretending to send.
 */
export type Email = { to: string; subject: string; text: string };

export type EmailResult = { status: "sent" } | { status: "disabled" };

export type EmailDeps = { enabled: boolean };

export async function sendEmail(email: Email, deps?: EmailDeps): Promise<EmailResult> {
  const { enabled } = deps ?? { enabled: serverEnv().NOTIFY_EMAIL_ENABLED };
  if (!enabled) return { status: "disabled" };
  void email;
  throw new Error("email provider not configured (D8, gate G2)");
}
