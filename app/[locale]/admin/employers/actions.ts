"use server";

import { hasLocale } from "next-intl";
import { refresh } from "next/cache";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { normaliseEmail } from "@/lib/auth/email";
import { isActiveAdmin } from "@/lib/auth/staff";
import { createAdminClient } from "@/lib/db/admin";
import { createClient } from "@/lib/db/server";
import { employerSchema, firstBadField, text } from "@/lib/employer/forms";
import { inviteStep, type InviteState } from "@/lib/employer/invite";
import { inviteDeps } from "@/lib/employer/invite-server";

const FIELDS = ["name", "country", "industry", "website", "email"] as const;
type Field = (typeof FIELDS)[number];

export type CreateEmployerState = {
  typed?: Partial<Record<Field, string>>;
  error?: { field: Field | "form"; code: "invalid" | "exists" | "unavailable" };
  /** Set once the employer exists; `invite` says how inviting its owner went. */
  created?: { name: string; invite: InviteState };
};

function localeOf(form: FormData) {
  const raw = form.get("locale");
  return typeof raw === "string" && hasLocale(routing.locales, raw) ? raw : routing.defaultLocale;
}

/**
 * E1: an admin adds an employer and invites its owner. The employer is
 * inserted as the admin (RLS rule 7); the invite uses the secret key, only
 * after the admin check. If the invite fails the employer stays, ownerless,
 * and the list offers to invite its owner again.
 */
export async function createEmployer(_prev: CreateEmployerState, form: FormData): Promise<CreateEmployerState> {
  const locale = localeOf(form);
  const typed = Object.fromEntries(FIELDS.map((f) => [f, text(form, f)])) as Record<Field, string>;

  const supabase = await createClient();
  if (!(await isActiveAdmin(supabase))) return redirect({ href: "/sign-in/email", locale });

  const parsed = employerSchema.safeParse(typed);
  if (!parsed.success) return { typed, error: { field: firstBadField(parsed.error) as Field, code: "invalid" } };
  const email = normaliseEmail(typed.email);
  if (!email) return { typed, error: { field: "email", code: "invalid" } };

  // Refuse a taken address before creating anything.
  const { data: existing, error: lookupError } = await createAdminClient().rpc("auth_user_by_email", { p_email: email });
  if (lookupError) return { typed, error: { field: "form", code: "unavailable" } };
  if (existing.length > 0) return { typed, error: { field: "email", code: "exists" } };

  const { data: employer, error } = await supabase.from("employers").insert(parsed.data).select("id, name").single();
  if (error) return { typed, error: { field: "form", code: "unavailable" } };

  const invite = await inviteStep(email, "owner", locale, await inviteDeps(employer.id, "owner", locale));
  refresh();
  return { created: { name: employer.name, invite } };
}

/** E1: invite the owner of an employer that has none (an earlier invite failed). */
export async function inviteOwner(_prev: InviteState, form: FormData): Promise<InviteState> {
  const locale = localeOf(form);
  if (!(await isActiveAdmin(await createClient()))) return redirect({ href: "/sign-in/email", locale });

  const employerId = z.uuid().safeParse(text(form, "employer_id"));
  if (!employerId.success) return { error: "unavailable" };

  const state = await inviteStep(text(form, "email"), "owner", locale, await inviteDeps(employerId.data, "owner", locale));
  if (state.invited) refresh();
  return state;
}
