"use server";

import { hasLocale } from "next-intl";
import { refresh } from "next/cache";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { currentMember } from "@/lib/auth/staff";
import { createClient } from "@/lib/db/server";
import { text } from "@/lib/employer/forms";
import { inviteStep, type InviteState } from "@/lib/employer/invite";
import { inviteDeps } from "@/lib/employer/invite-server";

/** E1: any active member invites a teammate to their own employer (team of 3). */
export async function inviteTeammate(_prev: InviteState, form: FormData): Promise<InviteState> {
  const raw = form.get("locale");
  const locale = typeof raw === "string" && hasLocale(routing.locales, raw) ? raw : routing.defaultLocale;

  const member = await currentMember(await createClient());
  if (!member) return redirect({ href: "/sign-in/email", locale });

  const state = await inviteStep(text(form, "email"), "member", locale, await inviteDeps(member.employerId, "member", locale));
  if (state.invited) refresh();
  return state;
}
