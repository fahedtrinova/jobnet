"use client";

import { useActionState, useId } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { fieldClass } from "@/components/ui/field";
import { initialInviteState, type InviteState } from "@/lib/employer/invite";

/**
 * One email field that sends an invite through the given server action.
 * After a success it shows who was invited and, in dev and preview while
 * email is off, the link to pass on by hand.
 */
export function InviteForm({
  action: serverAction,
  locale,
  hidden = {},
  label,
}: {
  action: (prev: InviteState, form: FormData) => Promise<InviteState>;
  locale: string;
  hidden?: Record<string, string>;
  label: string;
}) {
  const t = useTranslations("Invite");
  const [state, action, pending] = useActionState(serverAction, initialInviteState);
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className="flex flex-col gap-3">
      {state.invited && (
        <div role="status" className="flex flex-col gap-2 rounded-lg border bg-muted/40 p-4 text-sm">
          <p>{t.rich(state.link ? "shown" : "sent", { email: () => <bdi dir="ltr">{state.invited}</bdi> })}</p>
          {state.link && (
            <a href={state.link} dir="ltr" className="break-all text-start underline" data-testid="invite-link">
              {state.link}
            </a>
          )}
        </div>
      )}
      <form action={action} className="flex flex-col gap-3" noValidate key={state.invited ?? "form"}>
        <input type="hidden" name="locale" value={locale} />
        {Object.entries(hidden).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-email`} className="text-sm font-medium">
            {label}
          </label>
          <input
            id={`${id}-email`}
            name="email"
            type="email"
            dir="ltr"
            inputMode="email"
            autoComplete="off"
            required
            defaultValue={state.typed ?? ""}
            aria-invalid={state.error ? true : undefined}
            aria-describedby={state.error ? errorId : undefined}
            className={`${fieldClass} text-start`}
          />
        </div>
        {state.error && (
          <p id={errorId} role="alert" className="text-sm text-destructive">
            {t(`errors.${state.error}`)}
          </p>
        )}
        <Button type="submit" size="lg" className="h-11 sm:self-start" disabled={pending}>
          {pending ? t("working") : t("send")}
        </Button>
      </form>
    </div>
  );
}
