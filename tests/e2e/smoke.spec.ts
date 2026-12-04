import { expect, test, type Page } from "@playwright/test";
import ar from "../../messages/ar.json" with { type: "json" };
import en from "../../messages/en.json" with { type: "json" };

const locales = [
  { locale: "ar", dir: "rtl", messages: ar },
  { locale: "en", dir: "ltr", messages: en },
] as const;

/** Collects console errors and uncaught page errors for the whole test. */
function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console: ${msg.text()}`);
  });
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  return errors;
}

// The root picks a locale from the browser's languages, falling back to Arabic.
for (const [browserLocale, expected] of [
  ["ar-JO", "ar"],
  ["en-US", "en"],
  ["fr-FR", "ar"],
] as const) {
  test(`root sends a ${browserLocale} browser to /${expected}`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ locale: browserLocale });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page).toHaveURL(new RegExp(`/${expected}$`));
    await context.close();
  });
}

for (const { locale, dir, messages } of locales) {
  test.describe(`/${locale}`, () => {
    test("home renders in the right language and direction, without errors", async ({
      page,
    }) => {
      const errors = trackErrors(page);
      const res = await page.goto(`/${locale}`);
      expect(res?.status()).toBe(200);

      const html = page.locator("html");
      await expect(html).toHaveAttribute("lang", locale);
      await expect(html).toHaveAttribute("dir", dir);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        messages.HomePage.title,
      );
      await expect(
        page.getByRole("link", { name: messages.HomePage.seekerCta }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: messages.HomePage.employerCta }),
      ).toBeVisible();

      // Nothing spills sideways (a common RTL and phone-width failure).
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);

      await page.waitForLoadState("networkidle");
      expect(errors).toEqual([]);
    });

    test("security headers are set", async ({ page }) => {
      const res = await page.goto(`/${locale}`);
      const headers = res!.headers();
      expect(headers["content-security-policy"]).toContain(
        "default-src 'self'",
      );
      expect(headers["x-content-type-options"]).toBe("nosniff");
    });

    test("locale switcher goes to the other language", async ({ page }) => {
      const errors = trackErrors(page);
      const other = locales.find((l) => l.locale !== locale)!;
      await page.goto(`/${locale}`);
      await page
        .getByRole("link", {
          name: new RegExp(messages.LocaleSwitcher.switchTo),
        })
        .click();
      await expect(page).toHaveURL(new RegExp(`/${other.locale}$`));
      await expect(page.locator("html")).toHaveAttribute("dir", other.dir);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        other.messages.HomePage.title,
      );
      expect(errors).toEqual([]);
    });

    test("unknown page shows the localized 404", async ({ page }) => {
      const res = await page.goto(`/${locale}/no-such-page`);
      expect(res?.status()).toBe(404);
      await expect(page.locator("html")).toHaveAttribute("dir", dir);
      await expect(page.getByText(messages.NotFound.title)).toBeVisible();
    });
  });
}
