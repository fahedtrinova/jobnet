import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default function HomePage() {
  const t = useTranslations("HomePage");
  return (
    <section className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-6 px-4 py-16">
      <h1 className="max-w-2xl text-3xl font-semibold leading-tight sm:text-4xl">
        {t("title")}
      </h1>
      <p className="max-w-xl text-lg text-muted-foreground">{t("subtitle")}</p>
      <div className="flex flex-wrap gap-3">
        <Button asChild size="lg">
          <Link href="/sign-in">{t("seekerCta")}</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/">{t("employerCta")}</Link>
        </Button>
      </div>
    </section>
  );
}
