"use server";

import { hasLocale } from "next-intl";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { isConfirmType, isTokenHash } from "@/lib/auth/email";
import { landingPath } from "@/lib/auth/landing";
import { createClient } from "@/lib/db/server";

/**
 * Uses a one-time email link (sign-in or invite) and starts the session.
 * A server action, not a GET route: mail scanners fetch links, and a GET
 * would spend the token before the person clicks. Server actions also
 * check the request's origin, so another site can't post a token here.
 */
export async function confirmEmailLink(form: FormData) {
  const raw = form.get("locale");
  const locale = typeof raw === "string" && hasLocale(routing.locales, raw) ? raw : routing.defaultLocale;
  const tokenHash = form.get("token_hash");
  const type = form.get("type");
  if (!isTokenHash(tokenHash) || !isConfirmType(type)) {
    return redirect({ href: "/sign-in/email?error=link", locale });
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
  if (error) return redirect({ href: "/sign-in/email?error=link", locale });
  return redirect({ href: await landingPath(supabase), locale });
}
