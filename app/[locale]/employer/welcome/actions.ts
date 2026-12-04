"use server";

import { hasLocale } from "next-intl";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { currentMember } from "@/lib/auth/staff";
import { createClient } from "@/lib/db/server";
import { fullNameSchema, text } from "@/lib/employer/forms";

export type WelcomeState = { typed?: string; error?: "invalid_name" | "unavailable" };

/** E1: a new employer member sets their name (own row, through RLS). */
export async function saveName(_prev: WelcomeState, form: FormData): Promise<WelcomeState> {
  const raw = form.get("locale");
  const locale = typeof raw === "string" && hasLocale(routing.locales, raw) ? raw : routing.defaultLocale;
  const typed = text(form, "full_name");
  const parsed = fullNameSchema.safeParse(typed);
  if (!parsed.success) return { typed, error: "invalid_name" };

  const supabase = await createClient();
  const member = await currentMember(supabase);
  if (!member) return redirect({ href: "/sign-in/email", locale });

  const { error } = await supabase
    .from("profiles_users")
    .update({ full_name: parsed.data })
    .eq("user_id", member.userId);
  if (error) return { typed, error: "unavailable" };
  return redirect({ href: "/employer", locale });
}
