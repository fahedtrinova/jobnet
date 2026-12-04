import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { InviteForm } from "@/components/invite-form";
import { routing, type Locale } from "@/i18n/routing";
import { requireLanding } from "@/lib/auth/guard";
import { TEAM_LIMIT } from "@/lib/employer/invite";
import { inviteTeammate } from "./actions";

export async function generateMetadata() {
  const t = await getTranslations("Employer.team");
  return { title: t("title") };
}

/** E1: the employer's team (up to 3) and an invite form while there is room. */
export default async function TeamPage() {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations("Employer.team");

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <p className="text-muted-foreground">{t("intro", { limit: TEAM_LIMIT })}</p>
      </div>
      <Suspense fallback={null}>
        <Team locale={locale} />
      </Suspense>
    </section>
  );
}

async function Team({ locale }: { locale: Locale }) {
  const supabase = await requireLanding("/employer", locale);
  const t = await getTranslations("Employer.team");
  const { data: team } = await supabase.rpc("my_team");
  const members = team ?? [];

  return (
    <>
      <ul className="flex flex-col divide-y rounded-lg border" aria-label={t("listLabel")}>
        {members.map((m) => (
          <li key={m.user_id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 p-4">
            <span className="font-medium">{m.full_name?.trim() || t("noName")}</span>
            <span className="text-sm text-muted-foreground">
              <bdi dir="ltr">{m.email}</bdi> · {t(`roles.${m.role}`)}
            </span>
          </li>
        ))}
      </ul>
      {members.length < TEAM_LIMIT ? (
        <InviteForm action={inviteTeammate} locale={locale} label={t("inviteLabel")} />
      ) : (
        <p className="text-muted-foreground">{t("full", { limit: TEAM_LIMIT })}</p>
      )}
    </>
  );
}
