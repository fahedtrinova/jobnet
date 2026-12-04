import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { isConfirmType, isTokenHash } from "@/lib/auth/email";
import { confirmEmailLink } from "./actions";

export async function generateMetadata() {
  const t = await getTranslations("Auth.confirm");
  return { title: t("title") };
}

type Props = PageProps<"/[locale]/sign-in/confirm">;

/** Where an emailed sign-in or invite link lands; Continue uses the link. */
export default async function ConfirmPage({ searchParams }: Props) {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations("Auth.confirm");

  return (
    <section className="mx-auto flex w-full max-w-sm flex-1 flex-col gap-6 px-4 py-12">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <Suspense fallback={null}>
        <ConfirmForm searchParams={searchParams} locale={locale} />
      </Suspense>
    </section>
  );
}

async function ConfirmForm({ searchParams, locale }: { searchParams: Props["searchParams"]; locale: string }) {
  const t = await getTranslations("Auth.confirm");
  const { token_hash: tokenHash, type } = await searchParams;

  if (!isTokenHash(tokenHash) || !isConfirmType(type)) {
    return (
      <>
        <p role="alert" className="text-destructive">
          {t("broken")}
        </p>
        <Link href="/sign-in/email" className="underline underline-offset-4">
          {t("newLink")}
        </Link>
      </>
    );
  }

  return (
    <form action={confirmEmailLink} className="flex flex-col gap-4">
      <p className="text-muted-foreground">{t(type === "invite" ? "introInvite" : "intro")}</p>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="token_hash" value={tokenHash} />
      <input type="hidden" name="type" value={type} />
      <Button type="submit" size="lg" className="h-11">
        {t("continue")}
      </Button>
    </form>
  );
}
