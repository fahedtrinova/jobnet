import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { routing, type Locale } from "@/i18n/routing";
import { requireLanding } from "@/lib/auth/guard";

export async function generateMetadata() {
  const t = await getTranslations("Onboarding.next");
  return { title: t("title") };
}

/** Where a seeker lands after consent. The profile builder arrives in M2. */
export default async function OnboardingPage() {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) notFound();

  return (
    <section className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-4 px-4 py-12">
      <Suspense fallback={null}>
        <Content locale={locale} />
      </Suspense>
    </section>
  );
}

async function Content({ locale }: { locale: Locale }) {
  await requireLanding("/onboarding", locale);
  const t = await getTranslations("Onboarding.next");
  return (
    <>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="text-muted-foreground">{t("body")}</p>
    </>
  );
}
