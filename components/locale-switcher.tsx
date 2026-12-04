"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

export function LocaleSwitcher() {
  const t = useTranslations("LocaleSwitcher");
  const pathname = usePathname();
  const current = useLocale();
  const other = routing.locales.find((l) => l !== current) ?? routing.defaultLocale;

  return (
    <Link
      href={pathname}
      locale={other}
      hrefLang={other}
      lang={other}
      aria-label={`${t("label")}: ${t("switchTo")}`}
      className="rounded-md px-3 py-2 text-sm font-medium hover:bg-accent focus-visible:outline-2"
    >
      {t("switchTo")}
    </Link>
  );
}
