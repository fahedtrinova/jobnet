import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { routing, type Locale } from "@/i18n/routing";
import { requireLanding } from "@/lib/auth/guard";
import { TERMS_VERSION } from "@/lib/auth/terms";
import { ConsentForm } from "./consent-form";

export async function generateMetadata() {
  const t = await getTranslations("Onboarding.consent");
  return { title: t("title") };
}

const POINTS = ["matching", "control", "rights"] as const;

/** S1: the seeker agrees to the terms before any profile data is stored. */
export default async function ConsentPage() {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations("Onboarding.consent");

  return (
    <section className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 px-4 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <p className="text-muted-foreground">{t("intro")}</p>
      </div>
      <ul className="flex list-disc flex-col gap-2 ps-5">
        {POINTS.map((point) => (
          <li key={point}>{t(`points.${point}`)}</li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">
        {t.rich("version", {
          version: () => <bdi dir="ltr">{TERMS_VERSION}</bdi>,
        })}
      </p>
      <Suspense fallback={null}>
        <SeekerOnly locale={locale}>
          <ConsentForm locale={locale} />
        </SeekerOnly>
      </Suspense>
    </section>
  );
}

/** Shows the form only to a signed-in seeker who has not agreed yet. */
async function SeekerOnly({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  await requireLanding("/onboarding/consent", locale);
  return children;
}
