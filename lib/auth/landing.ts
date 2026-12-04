import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/database.types";
import { TERMS_PURPOSE, TERMS_VERSION } from "./terms";

/**
 * Where a signed-in user lands, by role (locale-free path):
 * seeker without the current consent -> /onboarding/consent, seeker -> /onboarding,
 * employer member -> /employer, admin -> /admin. No session -> /sign-in.
 * Reads through RLS as the user.
 */
export async function landingPath(supabase: SupabaseClient<Database>): Promise<string> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return "/sign-in";

  const { data: profile } = await supabase
    .from("profiles_users")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  switch (profile?.role) {
    case "admin":
      return "/admin";
    case "employer_member":
      return "/employer";
    default: {
      const { data: consent } = await supabase
        .from("consents")
        .select("id")
        .eq("user_id", user.id)
        .eq("purpose", TERMS_PURPOSE)
        .eq("terms_version", TERMS_VERSION)
        .is("withdrawn_at", null)
        .limit(1)
        .maybeSingle();
      return consent ? "/onboarding" : "/onboarding/consent";
    }
  }
}
