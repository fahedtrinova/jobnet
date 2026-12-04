import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { landingPath } from "@/lib/auth/landing";
import { signOut } from "@/lib/auth/sign-out";
import { createClient } from "@/lib/db/server";

const linkClass = "rounded-md px-3 py-2 text-sm font-medium hover:bg-accent focus-visible:outline-2";

/** Sign in link, or the account link and sign out. Reads cookies: render inside Suspense. */
export async function HeaderAccount({ locale }: { locale: string }) {
  const t = await getTranslations("Header");
  const supabase = await createClient();
  const landing = await landingPath(supabase);

  if (landing === "/sign-in") {
    return (
      <Link href="/sign-in" className={linkClass}>
        {t("signIn")}
      </Link>
    );
  }
  return (
    <>
      <Link href={landing} className={linkClass}>
        {t("account")}
      </Link>
      <form action={signOut}>
        <input type="hidden" name="locale" value={locale} />
        <button type="submit" className={linkClass}>
          {t("signOut")}
        </button>
      </form>
    </>
  );
}
