/**
 * Dev only: print a sign-in link for an admin or employer member, since
 * email sending is off (NOTIFY_EMAIL_ENABLED). Needs SUPABASE_SECRET_KEY.
 *
 *   pnpm auth:link <email> [ar|en]
 *
 * Refuses in production and for addresses that aren't active staff accounts
 * (generateLink would otherwise create a new account).
 */
import { createClient } from "@supabase/supabase-js";
import { confirmPageUrl, normaliseEmail } from "../../lib/auth/email";
import type { Database } from "../../lib/db/database.types";

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function main() {
  if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production")
    fail("auth:link is for development only.");

  const [rawEmail, locale = "en"] = process.argv.slice(2);
  const email = normaliseEmail(rawEmail ?? "");
  if (!email) fail("Usage: pnpm auth:link <email> [ar|en]");
  if (locale !== "ar" && locale !== "en") fail("Locale must be ar or en.");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  if (!url || !key) fail("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (.env.local).");

  const supabase = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: users, error: lookupError } = await supabase.rpc("auth_user_by_email", { p_email: email });
  if (lookupError) fail(`Lookup failed: ${lookupError.message}`);
  const user = users?.[0];
  if (!user || user.status !== "active" || (user.role !== "admin" && user.role !== "employer_member"))
    fail("No active admin or employer account has that email.");

  const { data, error } = await supabase.auth.admin.generateLink({ type: "magiclink", email });
  const tokenHash = data?.properties?.hashed_token;
  if (error || !tokenHash) fail(`Could not make a link: ${error?.message ?? "no token"}`);

  console.log(confirmPageUrl(site, locale, tokenHash, "magiclink"));
}

void main();
