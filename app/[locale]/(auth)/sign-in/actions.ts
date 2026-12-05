"use server";

import { headers } from "next/headers";
import { hasLocale } from "next-intl";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { landingPath } from "@/lib/auth/landing";
import { phoneSignInStep, type PhoneSignInState } from "@/lib/auth/phone-sign-in";
import { clientIp } from "@/lib/auth/client-ip";
import { hitRateLimit } from "@/lib/auth/rate-limit";
import { createClient } from "@/lib/db/server";

/** Both steps of phone sign-in (send code, check code), for useActionState. */
export async function phoneSignIn(_prev: PhoneSignInState, form: FormData): Promise<PhoneSignInState> {
  // next/root-params is not available in server actions, so the form carries the locale.
  const raw = form.get("locale");
  const locale = typeof raw === "string" && hasLocale(routing.locales, raw) ? raw : routing.defaultLocale;
  const supabase = await createClient();

  const result = await phoneSignInStep(form, {
    hitRateLimit,
    ip: clientIp(await headers()),
    sendOtp: async (phone) => {
      const { error } = await supabase.auth.signInWithOtp({ phone, options: { channel: "sms" } });
      return { ok: !error };
    },
    verifyOtp: async (phone, token) => {
      const { error } = await supabase.auth.verifyOtp({ phone, token, type: "sms" });
      return { ok: !error };
    },
  });

  if (!result.signedIn) return result.state;
  // redirect() throws, so it stays outside any try/catch.
  return redirect({ href: await landingPath(supabase), locale });
}
