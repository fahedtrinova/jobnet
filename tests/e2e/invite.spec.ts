import { expect, test, type Browser, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import ar from "../../messages/ar.json" with { type: "json" };
import en from "../../messages/en.json" with { type: "json" };

// E1 against a real Supabase stack (`supabase start` in CI, seeded admin-01):
// admin signs in by link → adds an employer and invites its owner → the owner
// opens the shown invite link, sets a name → invites a teammate → the teammate
// opens their link. Email is off, so links are shown (DEV_SHOW_INVITE_LINKS).
// Skipped unless E2E_AUTH=1. Needs SUPABASE_SECRET_KEY to make the admin's link.
const cases = [
  { locale: "ar", messages: ar },
  { locale: "en", messages: en },
] as const;
const ADMIN = "admin-01@example.test";

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console: ${msg.text()}`);
  });
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  return errors;
}

/** A one-time sign-in link for a seeded account, as `pnpm auth:link` makes it. */
async function signInPath(email: string, locale: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY");
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (error || !data.properties?.hashed_token) throw new Error(`generateLink failed: ${error?.message}`);
  return `/${locale}/sign-in/confirm?token_hash=${data.properties.hashed_token}&type=magiclink`;
}

/** Opens an invite (or sign-in) link in a fresh browser context and presses Continue. */
async function accept(browser: Browser, link: string) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = trackErrors(page);
  await page.goto(link);
  await page.locator("main button[type=submit]").click();
  return { page, errors };
}

test.describe("employer invites (E1)", () => {
  test.skip(!process.env.E2E_AUTH, "needs a Supabase stack (E2E_AUTH=1)");
  // Both locales sign in as the same ADMIN; a newer magic link replaces the
  // older one, so run them one after the other.
  test.describe.configure({ mode: "serial" });

  for (const { locale, messages } of cases) {
    test(`/${locale}: admin invites owner, owner sets name and invites teammate`, async ({
      page,
      browser,
    }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "desktop only (one flow per locale)");
      const run = `${Date.now().toString(36)}-${locale}`;
      const company = `E2E Company ${run}`;
      const ownerEmail = `owner-${run}@example.test`;
      const mateEmail = `mate-${run}@example.test`;
      const errors = trackErrors(page);
      const t = messages;

      // Admin signs in with a one-time link and opens Employers.
      await page.goto(await signInPath(ADMIN, locale));
      await page.locator("main button[type=submit]").click();
      await expect(page).toHaveURL(new RegExp(`/${locale}/admin$`));
      await page.getByRole("link", { name: t.Admin.home.employersLink }).click();
      await expect(page.getByRole("heading", { level: 1, name: t.Admin.employers.title })).toBeVisible();

      // A bad website is refused with a clear message.
      await page.fill("#name", company);
      await page.fill("#website", "petra.jo");
      await page.fill("#email", ownerEmail);
      await page.getByRole("button", { name: t.Admin.employers.create.submit }).click();
      await expect(page.locator("#create-error")).toHaveText(t.Admin.employers.create.errors.website);

      // Add the employer and invite its owner; email is off, so the link is shown.
      await page.fill("#website", "");
      await page.getByRole("button", { name: t.Admin.employers.create.submit }).click();
      const created = page.getByRole("status").filter({ has: page.getByTestId("invite-link") });
      await expect(created).toContainText(t.Admin.employers.create.created.replace("<name></name>", company));
      const ownerLink = await created.getByTestId("invite-link").getAttribute("href");
      expect(ownerLink).toMatch(new RegExp(`/${locale}/sign-in/confirm\\?token_hash=[0-9a-f]+&type=invite$`));

      // The same address can't be invited twice.
      await page.fill("#name", `${company} two`);
      await page.fill("#email", ownerEmail);
      await page.getByRole("button", { name: t.Admin.employers.create.submit }).click();
      await expect(page.locator("#create-error")).toHaveText(t.Admin.employers.create.errors.exists);

      // The owner accepts and must set a name before anything else.
      const owner = await accept(browser, ownerLink!);
      await expect(owner.page).toHaveURL(new RegExp(`/${locale}/employer/welcome$`));
      await owner.page.goto(`/${locale}/employer/team`);
      await expect(owner.page).toHaveURL(new RegExp(`/${locale}/employer/welcome$`));
      await owner.page.getByRole("button", { name: t.Employer.welcome.submit }).click();
      await expect(owner.page.getByRole("alert").filter({ hasText: t.Employer.welcome.errors.invalid_name })).toBeVisible();
      await owner.page.fill("#full_name", "Owner Test");
      await owner.page.getByRole("button", { name: t.Employer.welcome.submit }).click();
      await expect(owner.page).toHaveURL(new RegExp(`/${locale}/employer$`));
      await expect(owner.page.getByRole("heading", { level: 1, name: company })).toBeVisible();
      await expect(owner.page.getByText(t.Employer.home.hello.replace("{name}", "Owner Test"))).toBeVisible();

      // The owner invites a teammate.
      await owner.page.getByRole("link", { name: t.Employer.home.teamLink }).click();
      const list = owner.page.getByRole("list", { name: t.Employer.team.listLabel });
      await expect(list.getByRole("listitem")).toHaveCount(1);
      await expect(list).toContainText(ownerEmail);
      await owner.page.getByLabel(t.Employer.team.inviteLabel).fill(mateEmail);
      await owner.page.getByRole("button", { name: t.Invite.send }).click();
      const mateLink = await owner.page.getByTestId("invite-link").getAttribute("href");
      expect(mateLink).toContain("&type=invite");
      await expect(list.getByRole("listitem")).toHaveCount(2);
      await expect(list).toContainText(mateEmail);

      // An address with an account (the admin's) can't be invited.
      await owner.page.getByLabel(t.Employer.team.inviteLabel).fill(ADMIN);
      await owner.page.getByRole("button", { name: t.Invite.send }).click();
      await expect(owner.page.getByRole("alert").filter({ hasText: t.Invite.errors.exists })).toBeVisible();

      // The teammate accepts and lands on welcome; the link is single-use.
      const mate = await accept(browser, mateLink!);
      await expect(mate.page).toHaveURL(new RegExp(`/${locale}/employer/welcome$`));
      const again = await accept(browser, mateLink!);
      await expect(again.page).toHaveURL(/error=link/);

      // The owner can't reach admin pages.
      await owner.page.goto(`/${locale}/admin/employers`);
      await expect(owner.page).not.toHaveURL(/\/admin/);

      expect(errors).toEqual([]);
      expect(owner.errors).toEqual([]);
      expect(mate.errors).toEqual([]);
      for (const p of [owner.page, mate.page, again.page]) await p.context().close();
    });
  }
});
