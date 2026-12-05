import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { InviteForm } from "@/components/invite-form";
import { routing, type Locale } from "@/i18n/routing";
import { requireLanding } from "@/lib/auth/guard";
import { inviteOwner } from "./actions";
import { CreateEmployerForm } from "./create-employer-form";

export async function generateMetadata() {
  const t = await getTranslations("Admin.employers");
  return { title: t("title") };
}

const LIST_SIZE = 50;

/** E1: admins add employers, invite owners, and see the newest employers. */
export default async function AdminEmployersPage() {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations("Admin.employers");

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-12">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <Suspense fallback={null}>
        <Content locale={locale} />
      </Suspense>
    </section>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const supabase = await requireLanding("/admin", locale);
  const t = await getTranslations("Admin.employers");
  const { data } = await supabase
    .from("employers")
    .select("id, name, country, verified, employer_members(role)")
    .order("created_at", { ascending: false })
    .limit(LIST_SIZE);
  const employers = data ?? [];

  return (
    <>
      <div className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{t("create.title")}</h2>
        <CreateEmployerForm locale={locale} />
      </div>
      <div className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{t("list.title", { count: LIST_SIZE })}</h2>
        {employers.length === 0 && <p className="text-muted-foreground">{t("list.empty")}</p>}
        <ul className="flex flex-col divide-y rounded-lg border empty:hidden">
          {employers.map((e) => {
            const hasOwner = e.employer_members.some((m) => m.role === "owner");
            return (
              <li key={e.id} className="flex flex-col gap-3 p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="font-medium">
                    <bdi>{e.name}</bdi>
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {t(`create.countries.${e.country as "JO" | "AE"}`)} ·{" "}
                    {t("list.members", { count: e.employer_members.length })}
                    {e.verified ? ` · ${t("list.verified")}` : ""}
                  </span>
                </div>
                {!hasOwner && (
                  <div className="flex flex-col gap-2">
                    <p className="text-sm text-destructive">{t("list.noOwner")}</p>
                    <InviteForm
                      action={inviteOwner}
                      locale={locale}
                      hidden={{ employer_id: e.id }}
                      label={t("create.ownerEmail")}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
