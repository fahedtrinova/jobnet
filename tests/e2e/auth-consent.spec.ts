import { expect, test, type Page } from "@playwright/test";
import ar from "../../messages/ar.json" with { type: "json" };
import en from "../../messages/en.json" with { type: "json" };

// Phone sign-in → consent → onboarding → sign out, against a real Supabase stack
// (`supabase start` in CI). Uses the test OTP numbers from supabase/config.jsonc, so
// no text is ever sent. Skipped unless E2E_AUTH=1.
//
// Each locale gets its own test number, and the flow runs on desktop only: sends are
// capped at 5 per number per hour, and a retry must not trip the cap.
const cases = [
  { locale: "ar", messages: ar, localPhone: "0790000001" },
  { locale: "en", messages: en, localPhone: "0790000002" },
] as const;
const TEST_CODE = "123456";

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console: ${msg.text()}`);
  });
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  return errors;
}

test.describe("phone sign-in and consent", () => {
  test.skip(!process.env.E2E_AUTH, "needs a Supabase stack (E2E_AUTH=1)");

  for (const { locale, messages, localPhone } of cases) {
    test(`/${locale}: sign in, consent, onboarding, sign out`, async ({
      page,
    }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "desktop only (rate cap)");
      const errors = trackErrors(page);
      const header = page.locator("header");

      // Signed out: onboarding sends you to sign in; header offers sign in.
      await page.goto(`/${locale}/onboarding`);
      await expect(page).toHaveURL(new RegExp(`/${locale}/sign-in$`));
      await expect(
        header.getByRole("link", { name: messages.Header.signIn }),
      ).toBeVisible();

      // Phone step, then code step.
      await page.fill("#phone", localPhone);
      await page.click("button[value=send]");
      await page.fill("#code", TEST_CODE);
      await page.click("button[value=verify]");

      // A first run lands on consent; a retry of an already-consented user skips it.
      await expect(page).toHaveURL(
        new RegExp(`/${locale}/onboarding(/consent)?$`),
      );
      if (page.url().endsWith("/consent")) {
        // Onboarding is closed until consent is given.
        await page.goto(`/${locale}/onboarding`);
        await expect(page).toHaveURL(
          new RegExp(`/${locale}/onboarding/consent$`),
        );

        // Submitting without the box ticked is refused.
        await page.locator("main button[type=submit]").click();
        await expect(page.locator("#consent-error")).toHaveText(
          messages.Onboarding.consent.errors.must_agree,
        );

        await page.check("input[name=agree]");
        await page.locator("main button[type=submit]").click();
        await expect(page).toHaveURL(new RegExp(`/${locale}/onboarding$`));
      }
      // Next keeps the previous route mounted but hidden, so match the visible heading.
      await expect(
        page.getByRole("heading", {
          level: 1,
          name: messages.Onboarding.next.title,
        }),
      ).toBeVisible();

      // Signed in: sign-in and consent pages send you on to your landing page.
      await page.goto(`/${locale}/sign-in`);
      await expect(page).toHaveURL(new RegExp(`/${locale}/onboarding$`));
      await page.goto(`/${locale}/onboarding/consent`);
      await expect(page).toHaveURL(new RegExp(`/${locale}/onboarding$`));

      // Sign out clears the session cookies.
      await header
        .getByRole("button", { name: messages.Header.signOut })
        .click();
      await expect(page).toHaveURL(new RegExp(`/${locale}$`));
      await expect(
        header.getByRole("link", { name: messages.Header.signIn }),
      ).toBeVisible();
      const cookies = await page.context().cookies();
      expect(cookies.filter((c) => c.name.startsWith("sb-"))).toEqual([]);

      expect(errors).toEqual([]);
    });
  }
});
