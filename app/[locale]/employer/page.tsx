import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { requireLanding } from "@/lib/auth/guard";
import { currentMember } from "@/lib/auth/staff";

export async function generateMetadata() {
  const t = await getTranslations("Employer.home");
  return { title: t("title") };
}

/** Employer home. Jobs and applicants arrive in later milestones. */
export default async function EmployerPage() {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) notFound();

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-12">
      <Suspense fallback={null}>
        <Content locale={locale} />
      </Suspense>
    </section>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const supabase = await requireLanding("/employer", locale);
  const member = await currentMember(supabase);
  const t = await getTranslations("Employer.home");
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">
          <bdi>{member?.employerName}</bdi>
        </h1>
        <p className="text-muted-foreground">{t("hello", { name: member?.fullName ?? "" })}</p>
      </div>
      <p>{t("soon")}</p>
      <Link href="/employer/team" className="self-start font-medium underline underline-offset-4">
        {t("teamLink")}
      </Link>
    </>
  );
}
