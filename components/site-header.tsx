import { Suspense } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { HeaderAccount } from "./header-account";
import { LocaleSwitcher } from "./locale-switcher";

export function SiteHeader() {
  const t = useTranslations("Common");
  const locale = useLocale();
  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4">
        <Link href="/" className="text-lg font-semibold">
          {t("brand")}
        </Link>
        <nav className="flex items-center gap-1">
          {/* The account part reads the session, so it streams in after the static shell. */}
          <Suspense fallback={null}>
            <HeaderAccount locale={locale} />
          </Suspense>
          <LocaleSwitcher />
        </nav>
      </div>
    </header>
  );
}
