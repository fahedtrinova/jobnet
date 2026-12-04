import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env/public";
import { requireSecretKey } from "@/lib/env/server";
import type { Database } from "./database.types";

/**
 * Privileged client that BYPASSES RLS. Server code only (route handlers,
 * background jobs), and only after the caller has checked authorisation
 * itself. Never pass its results to the client unfiltered.
 */
export function createAdminClient() {
  return createClient<Database>(
    publicEnv().NEXT_PUBLIC_SUPABASE_URL,
    requireSecretKey(),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
