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

  // Auth stores a random hash itself on every sign-up, so the database
  // blanks the hash rather than refusing the row (migration
  // 20261205120000_blank_passwords). A password sign-up may leave an
  // unconfirmed account; what matters is that the password never signs in.
  const password = "Pw-" + "x".repeat(16);

  test("signUp with a phone and password gives no session and the password never works", async ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "API only");
    const { anon } = clients();
    const phone = "+962790000003";
    const { data } = await anon.auth.signUp({ phone, password });
    expect(data.session).toBeNull();
    const signIn = await anon.auth.signInWithPassword({ phone, password });
    expect(signIn.data.session).toBeNull();
  });

  test("signUp with an email and password: the password fails even once the account is confirmed", async ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "API only");
    const { anon, admin } = clients();
    const email = `pw-${Date.now().toString(36)}@example.test`;
    const { data } = await anon.auth.signUp({ email, password });
    expect(data.session).toBeNull();

    const { data: found, error: findError } = await admin.rpc("auth_user_by_email", { p_email: email });
    expect(findError).toBeNull();
    const userId = found?.[0]?.user_id;
    try {
      if (userId) {
        const { error } = await admin.auth.admin.updateUserById(userId, { email_confirm: true });
        expect(error).toBeNull();
      }
      const signIn = await anon.auth.signInWithPassword({ email, password });
      expect(signIn.error).not.toBeNull();
      expect(signIn.data.session).toBeNull();

      // Setting a password through the admin API is blanked too.
      if (userId) {
        await admin.auth.admin.updateUserById(userId, { password });
        const again = await anon.auth.signInWithPassword({ email, password });
        expect(again.data.session).toBeNull();
      }
    } finally {
      if (userId) await admin.auth.admin.deleteUser(userId);
    }
  });
});
