import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { requireLanding } from "@/lib/auth/guard";

export async function generateMetadata() {
  const t = await getTranslations("Admin.home");
  return { title: t("title") };
}

/** Admin home. More tools arrive with later milestones. */
export default async function AdminPage() {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations("Admin.home");

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-12">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <Suspense fallback={null}>
        <Content locale={locale} />
      </Suspense>
    </section>
  );
}

async function Content({ locale }: { locale: Locale }) {
  await requireLanding("/admin", locale);
  const t = await getTranslations("Admin.home");
  return (
    <Link href="/admin/employers" className="self-start font-medium underline underline-offset-4">
      {t("employersLink")}
    </Link>
  );
}
