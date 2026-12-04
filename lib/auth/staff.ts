import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/database.types";

type Client = SupabaseClient<Database>;

/** The signed-in user's own profile row (RLS: own rows only), or null. */
async function ownProfile(supabase: Client) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("profiles_users")
    .select("user_id, role, status, full_name")
    .eq("user_id", user.id)
    .maybeSingle();
  return data;
}

/** True only for an active admin. Server actions check this before acting. */
export async function isActiveAdmin(supabase: Client): Promise<boolean> {
  const profile = await ownProfile(supabase);
  return profile?.role === "admin" && profile.status === "active";
}

export type Member = {
  userId: string;
  employerId: string;
  employerName: string;
  role: Database["public"]["Enums"]["member_role"];
  fullName: string | null;
};

/** The signed-in active employer member and their employer, or null. */
export async function currentMember(supabase: Client): Promise<Member | null> {
  const profile = await ownProfile(supabase);
  if (profile?.role !== "employer_member" || profile.status !== "active") return null;
  const { data } = await supabase
    .from("employer_members")
    .select("employer_id, role, employers(name)")
    .eq("user_id", profile.user_id)
    .maybeSingle();
  if (!data) return null;
  return {
    userId: profile.user_id,
    employerId: data.employer_id,
    employerName: data.employers?.name ?? "",
    role: data.role,
    fullName: profile.full_name,
  };
}
