"use server";

import { hasLocale } from "next-intl";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { landingPath } from "@/lib/auth/landing";
import { TERMS_PURPOSE, TERMS_VERSION } from "@/lib/auth/terms";
import { createClient } from "@/lib/db/server";

export type ConsentState = { error: "must_agree" | "unavailable" | null };

/**
 * Records the seeker's agreement to the current terms (S1), as the user
 * (RLS: own rows only). Only someone whose landing is the consent screen may
 * consent; anyone else is sent to their own landing page.
 */
export async function acceptTerms(_prev: ConsentState, form: FormData): Promise<ConsentState> {
  const raw = form.get("locale");
  const locale = typeof raw === "string" && hasLocale(routing.locales, raw) ? raw : routing.defaultLocale;
  if (form.get("agree") !== "yes") return { error: "must_agree" };

  const supabase = await createClient();
  const landing = await landingPath(supabase);
  if (landing !== "/onboarding/consent") return redirect({ href: landing, locale });

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return redirect({ href: "/sign-in", locale });
  const { error } = await supabase
    .from("consents")
    .insert({ user_id: user.id, purpose: TERMS_PURPOSE, terms_version: TERMS_VERSION });
  if (error) return { error: "unavailable" };

  return redirect({ href: "/onboarding", locale });
}
