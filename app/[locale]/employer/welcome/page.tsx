import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { routing, type Locale } from "@/i18n/routing";
import { requireLanding } from "@/lib/auth/guard";
import { currentMember } from "@/lib/auth/staff";
import { WelcomeForm } from "./welcome-form";

export async function generateMetadata() {
  const t = await getTranslations("Employer.welcome");
  return { title: t("title") };
}

/** E1: first stop for an invited employer member, who sets their name. */
export default async function WelcomePage() {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations("Employer.welcome");

  return (
    <section className="mx-auto flex w-full max-w-sm flex-1 flex-col gap-6 px-4 py-12">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <Suspense fallback={null}>
        <Content locale={locale} />
      </Suspense>
    </section>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const supabase = await requireLanding("/employer/welcome", locale);
  const member = await currentMember(supabase);
  const t = await getTranslations("Employer.welcome");
  return (
    <>
      <p className="text-muted-foreground">
        {t.rich("intro", { employer: () => <bdi>{member?.employerName}</bdi> })}
      </p>
      <WelcomeForm locale={locale} />
    </>
  );
}
