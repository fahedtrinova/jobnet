import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/database.types";
import { landingPath } from "@/lib/auth/landing";

type Profile = { role: string; full_name: string | null; status: string } | null;

/** Just enough of the client for landingPath: getUser, and maybeSingle per table. */
function fakeClient(opts: { user?: boolean; profile?: Profile; consent?: boolean }) {
  const rows: Record<string, unknown> = {
    profiles_users: opts.profile ?? null,
    consents: opts.consent ? { id: "c1" } : null,
  };
  const query = (table: string) => {
    const q = {
      select: () => q,
      eq: () => q,
      is: () => q,
      limit: () => q,
      maybeSingle: async () => ({ data: rows[table], error: null }),
    };
    return q;
  };
  return {
    auth: { getUser: async () => ({ data: { user: opts.user === false ? null : { id: "u1" } } }) },
    from: query,
  } as unknown as SupabaseClient<Database>;
}

const p = (role: string, status = "active", full_name: string | null = "Rana") => ({ role, status, full_name });

describe("landingPath", () => {
  it("signed out -> sign-in", async () => {
    expect(await landingPath(fakeClient({ user: false }))).toBe("/sign-in");
  });
  it("routes active users by role", async () => {
    expect(await landingPath(fakeClient({ profile: p("admin") }))).toBe("/admin");
    expect(await landingPath(fakeClient({ profile: p("employer_member") }))).toBe("/employer");
    expect(await landingPath(fakeClient({ profile: p("employer_member", "active", " ") }))).toBe("/employer/welcome");
    expect(await landingPath(fakeClient({ profile: p("seeker") }))).toBe("/onboarding/consent");
    expect(await landingPath(fakeClient({ profile: p("seeker"), consent: true }))).toBe("/onboarding");
  });
  it("suspended or deleted accounts of any role -> suspended", async () => {
    for (const role of ["admin", "employer_member", "seeker"])
      for (const status of ["suspended", "deleted"])
        expect(await landingPath(fakeClient({ profile: p(role, status), consent: true }))).toBe("/suspended");
  });
});
