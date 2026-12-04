import "server-only";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { createAdminClient } from "@/lib/db/admin";
import { publicEnv } from "@/lib/env/public";
import { showInviteLinks } from "@/lib/env/server";
import { sendEmail } from "@/lib/notify/email";
import type { InviteDeps } from "./invite";

/**
 * Supabase wiring for inviteStep. Uses the secret key, so call it only after
 * the server action has checked that the caller may invite to this employer.
 */
export async function inviteDeps(
  employerId: string,
  role: "owner" | "member",
  locale: string,
): Promise<InviteDeps> {
  const admin = createAdminClient();
  const t = await getTranslations({
    locale: hasLocale(routing.locales, locale) ? locale : routing.defaultLocale,
    namespace: "Invite.message",
  });
  return {
    accountExists: async (email) => {
      const { data, error } = await admin.rpc("auth_user_by_email", { p_email: email });
      if (error) throw new Error("user lookup failed");
      return (data?.length ?? 0) > 0;
    },
    team: async () => {
      const { data, error } = await admin.from("employer_members").select("role").eq("employer_id", employerId);
      if (error) throw new Error("team lookup failed");
      return { size: data.length, hasOwner: data.some((m) => m.role === "owner") };
    },
    generateInvite: async (email) => {
      const { data, error } = await admin.auth.admin.generateLink({
        type: "invite",
        email,
        options: { data: { locale } },
      });
      const tokenHash = data?.properties?.hashed_token;
      if (error || !data.user || !tokenHash) return null;
      return { userId: data.user.id, tokenHash };
    },
    attach: async (userId, email) => {
      const { error } = await admin.rpc("admin_attach_member", {
        p_user_id: userId,
        p_employer_id: employerId,
        p_role: role,
        p_email: email,
      });
      if (error) throw new Error("attach failed");
    },
    deleteUser: (userId) => admin.auth.admin.deleteUser(userId),
    sendEmail,
    showLinkWhenEmailOff: showInviteLinks(),
    siteUrl: publicEnv().NEXT_PUBLIC_SITE_URL,
    message: (url) => ({ subject: t("subject"), text: t("text", { url }) }),
  };
}
