import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

// Review B1, against the real Auth server (`supabase start` in CI): the signup
// endpoint must not create a password account, by phone or by email, and so
// never hands out a session without a code or link. Skipped unless E2E_AUTH=1.
test.describe("no password accounts (B1)", () => {
  test.skip(!process.env.E2E_AUTH, "needs a Supabase stack (E2E_AUTH=1)");

  function clients() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const pub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const sec = process.env.SUPABASE_SECRET_KEY;
    if (!url || !pub || !sec) throw new Error("set the Supabase URL and keys");
    const opts = { auth: { persistSession: false, autoRefreshToken: false } };
    return { anon: createClient(url, pub, opts), admin: createClient(url, sec, opts) };
  }

  test("signUp with a phone and password is refused", async ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "API only");
    const { anon } = clients();
    const phone = "+962790000003";
    const password = "Pw-" + "x".repeat(16);
    const { data, error } = await anon.auth.signUp({ phone, password });
    expect(error).not.toBeNull();
    expect(data.session).toBeNull();
    const signIn = await anon.auth.signInWithPassword({ phone, password });
    expect(signIn.data.session).toBeNull();
  });

  test("signUp with an email and password is refused and creates no account", async ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "API only");
    const { anon, admin } = clients();
    const email = `pw-${Date.now().toString(36)}@example.test`;
    const password = "Pw-" + "x".repeat(16);
    const { data, error } = await anon.auth.signUp({ email, password });
    expect(error).not.toBeNull();
    expect(data.session).toBeNull();
    const { data: found } = await admin.rpc("auth_user_by_email", { p_email: email });
    expect(found ?? []).toEqual([]);
  });
});
