import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { routing, type Locale } from "@/i18n/routing";
import { requireLanding } from "@/lib/auth/guard";
import { signOut } from "@/lib/auth/sign-out";
import { Button } from "@/components/ui/button";

export async function generateMetadata() {
  const t = await getTranslations("Suspended");
  return { title: t("title") };
}

/** Where suspended and deleted accounts land. Everyone else is sent to their own page. */
export default async function SuspendedPage() {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations("Suspended");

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
  await requireLanding("/suspended", locale);
  const t = await getTranslations("Suspended");
  return (
    <>
      <p className="text-muted-foreground">{t("body")}</p>
      <form action={signOut}>
        <input type="hidden" name="locale" value={locale} />
        <Button type="submit" size="lg" className="h-11">
          {t("signOut")}
        </Button>
      </form>
    </>
  );
}
