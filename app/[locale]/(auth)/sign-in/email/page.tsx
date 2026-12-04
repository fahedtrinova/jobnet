import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { Link, redirect } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { landingPath } from "@/lib/auth/landing";
import { createClient } from "@/lib/db/server";
import { EmailSignInForm } from "./email-sign-in-form";

export async function generateMetadata() {
  const t = await getTranslations("Auth.email");
  return { title: t("title") };
}

/** Sign-in by emailed link, for employers and admins. */
export default async function EmailSignInPage({ searchParams }: PageProps<"/[locale]/sign-in/email">) {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations("Auth.email");

  return (
    <section className="mx-auto flex w-full max-w-sm flex-1 flex-col gap-6 px-4 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <p className="text-muted-foreground">{t("intro")}</p>
      </div>
      <Suspense fallback={null}>
        <LinkError searchParams={searchParams} message={t("errors.link")} />
      </Suspense>
      <EmailSignInForm locale={locale} />
      <Link href="/sign-in" className="text-sm underline underline-offset-4">
        {t("seekerLink")}
      </Link>
      <Suspense fallback={null}>
        <SignedInRedirect locale={locale} />
      </Suspense>
    </section>
  );
}

/** Shown when a link from an email didn't work (expired or already used). */
async function LinkError({
  searchParams,
  message,
}: {
  searchParams: PageProps<"/[locale]/sign-in/email">["searchParams"];
  message: string;
}) {
  const { error } = await searchParams;
  if (error !== "link") return null;
  return (
    <p role="alert" id="link-error" className="text-sm text-destructive">
      {message}
    </p>
  );
}

async function SignedInRedirect({ locale }: { locale: Locale }) {
  const landing = await landingPath(await createClient());
  if (landing !== "/sign-in") redirect({ href: landing, locale });
  return null;
}
