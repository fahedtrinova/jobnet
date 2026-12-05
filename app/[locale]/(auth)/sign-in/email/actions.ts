"use server";

import { headers } from "next/headers";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { emailSignInStep, type EmailSignInState } from "@/lib/auth/email-sign-in";
import { clientIp } from "@/lib/auth/client-ip";
import { hitRateLimit } from "@/lib/auth/rate-limit";
import { createAdminClient } from "@/lib/db/admin";
import { publicEnv } from "@/lib/env/public";
import { sendEmail } from "@/lib/notify/email";

/** Sends a one-time sign-in link to an admin or employer member. */
export async function emailSignIn(_prev: EmailSignInState, form: FormData): Promise<EmailSignInState> {
  const raw = form.get("locale");
  const locale = typeof raw === "string" && hasLocale(routing.locales, raw) ? raw : routing.defaultLocale;
  const email = form.get("email");
  const t = await getTranslations({ locale, namespace: "Auth.email.message" });

  return emailSignInStep(typeof email === "string" ? email : "", locale, {
    hitRateLimit,
    ip: clientIp(await headers()),
    findUser: async (address) => {
      const { data, error } = await createAdminClient().rpc("auth_user_by_email", { p_email: address });
      if (error) throw new Error("user lookup failed");
      return data?.[0] ?? null;
    },
    generateLink: async (address) => {
      const { data, error } = await createAdminClient().auth.admin.generateLink({ type: "magiclink", email: address });
      return error ? null : (data.properties?.hashed_token ?? null);
    },
    sendEmail,
    siteUrl: publicEnv().NEXT_PUBLIC_SITE_URL,
    message: (url) => ({ subject: t("subject"), text: t("text", { url }) }),
  });
}
