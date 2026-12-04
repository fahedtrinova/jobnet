import "server-only";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { createClient } from "@/lib/db/server";
import { landingPath } from "./landing";

/**
 * Keeps a page for the users whose landing path is `path` and sends everyone
 * else to their own landing path (signed out -> /sign-in). Reads cookies, so
 * call it inside a Suspense boundary. Returns the client for further reads.
 */
export async function requireLanding(path: string, locale: Locale) {
  const supabase = await createClient();
  const landing = await landingPath(supabase);
  if (landing !== path) redirect({ href: landing, locale });
  return supabase;
}
