/**
 * Create an admin account on the project in NEXT_PUBLIC_SUPABASE_URL.
 * This is how hosted projects get admins; the local seed has admin-01.
 * Needs SUPABASE_SECRET_KEY (from team secrets, never a file in the repo).
 *
 *   pnpm admin:bootstrap <email> "<full name>" [ar|en]
 *
 * The account has no password. Sign in with an email link: `pnpm auth:link
 * <email>` in development, the sign-in page once email sending is on.
 */
import { createClient } from "@supabase/supabase-js";
import { bootstrapAdmin } from "../../lib/admin/bootstrap";
import type { Database } from "../../lib/db/database.types";

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function main() {
  const [email, fullName, locale] = process.argv.slice(2);
  if (!email || !fullName) fail('Usage: pnpm admin:bootstrap <email> "<full name>" [ar|en]');

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) fail("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY.");
  console.log(`Project: ${new URL(url).host}`);

  const supabase = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const result = await bootstrapAdmin(
    { email, fullName, locale },
    {
      findAccount: async (e) => {
        const { data, error } = await supabase.rpc("auth_user_by_email", { p_email: e });
        if (error) throw new Error(`Lookup failed: ${error.message}`);
        return data?.[0] ?? null;
      },
      createUser: async (e, l) => {
        const { data, error } = await supabase.auth.admin.createUser({
          email: e,
          email_confirm: true,
          user_metadata: { locale: l },
        });
        if (error || !data.user) throw new Error(`Could not create the account: ${error?.message}`);
        return data.user.id;
      },
      promote: async (userId, e, name, l) => {
        const { data, error } = await supabase
          .from("profiles_users")
          .update({ role: "admin", email: e, full_name: name, locale: l })
          .eq("user_id", userId)
          .eq("role", "seeker")
          .select("user_id");
        if (error) throw new Error(`Could not make the account an admin: ${error.message}`);
        return data.length === 1;
      },
      deleteUser: (userId) => supabase.auth.admin.deleteUser(userId),
    },
  );

  if (result.status === "error") fail(result.message);
  if (result.status === "already_admin") console.log(`${result.email} is already an active admin; nothing changed.`);
  else console.log(`Created admin ${result.email} (${result.userId}). Sign in with an email link.`);
}

main().catch((err: unknown) => fail(err instanceof Error ? err.message : String(err)));
