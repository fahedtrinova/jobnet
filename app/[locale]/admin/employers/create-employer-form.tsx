"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { fieldClass } from "@/components/ui/field";
import { createEmployer, type CreateEmployerState } from "./actions";

const initial: CreateEmployerState = {};

export function CreateEmployerForm({ locale }: { locale: string }) {
  const t = useTranslations("Admin.employers.create");
  const ti = useTranslations("Invite");
  const [state, action, pending] = useActionState(createEmployer, initial);
  const errorId = "create-error";
  const bad = (field: string) =>
    state.error?.field === field ? { "aria-invalid": true, "aria-describedby": errorId } : {};
  const typed = state.typed ?? {};
  const invite = state.created?.invite;

  return (
    <div className="flex flex-col gap-4">
      {state.created && invite && (
        <div role="status" className="flex flex-col gap-2 rounded-lg border bg-muted/40 p-4 text-sm">
          <p>{t.rich("created", { name: () => <bdi>{state.created?.name}</bdi> })}</p>
          {invite.invited ? (
            <p>{ti.rich(invite.link ? "shown" : "sent", { email: () => <bdi dir="ltr">{invite.invited}</bdi> })}</p>
          ) : (
            <p className="text-destructive">
              {t("inviteFailed", { reason: ti(`errors.${invite.error ?? "unavailable"}`) })}
            </p>
          )}
          {invite.link && (
            <a href={invite.link} dir="ltr" className="break-all text-start underline" data-testid="invite-link">
              {invite.link}
            </a>
          )}
        </div>
      )}
      <form
        action={action}
        className="grid gap-4 sm:grid-cols-2"
        noValidate
        key={state.created ? `done-${state.created.name}` : "form"}
      >
        <input type="hidden" name="locale" value={locale} />
        <Field id="name" label={t("name")}>
          <input id="name" name="name" required maxLength={200} defaultValue={typed.name} className={fieldClass} {...bad("name")} />
        </Field>
        <Field id="country" label={t("country")}>
          <select
            id="country"
            name="country"
            key={`country-${typed.country ?? ""}`}
            defaultValue={typed.country || "JO"}
            className={fieldClass}
            {...bad("country")}
          >
            <option value="JO">{t("countries.JO")}</option>
            <option value="AE">{t("countries.AE")}</option>
          </select>
        </Field>
        <Field id="industry" label={t("industry")}>
          <input id="industry" name="industry" maxLength={100} defaultValue={typed.industry} className={fieldClass} {...bad("industry")} />
        </Field>
        <Field id="website" label={t("website")}>
          <input
            id="website"
            name="website"
            type="url"
            dir="ltr"
            inputMode="url"
            placeholder="https://"
            maxLength={200}
            defaultValue={typed.website}
            className={`${fieldClass} text-start`}
            {...bad("website")}
          />
        </Field>
        <Field id="email" label={t("ownerEmail")}>
          <input
            id="email"
            name="email"
            type="email"
            dir="ltr"
            inputMode="email"
            autoComplete="off"
            required
            defaultValue={typed.email}
            className={`${fieldClass} text-start`}
            {...bad("email")}
          />
        </Field>
        {state.error && (
          <p id={errorId} role="alert" className="text-sm text-destructive sm:col-span-2">
            {state.error.code === "invalid" ? t(`errors.${state.error.field}`) : t(`errors.${state.error.code}`)}
          </p>
        )}
        <Button type="submit" size="lg" className="h-11 sm:col-span-2 sm:justify-self-start" disabled={pending}>
          {pending ? t("working") : t("submit")}
        </Button>
      </form>
    </div>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
    </div>
  );
}
