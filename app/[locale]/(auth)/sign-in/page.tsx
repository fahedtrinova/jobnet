import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { routing } from "@/i18n/routing";
import { PhoneSignInForm } from "./phone-sign-in-form";

export async function generateMetadata() {
  const t = await getTranslations("Auth.phone");
  return { title: t("title") };
}

/** Seeker sign-in by phone. Needs no session, so the page itself stays static. */
export default async function SignInPage() {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations("Auth.phone");

  return (
    <section className="mx-auto flex w-full max-w-sm flex-1 flex-col gap-6 px-4 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <p className="text-muted-foreground">{t("intro")}</p>
      </div>
      <PhoneSignInForm locale={locale} />
    </section>
  );
}
