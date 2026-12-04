"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { acceptTerms, type ConsentState } from "./actions";

const initial: ConsentState = { error: null };

export function ConsentForm({ locale }: { locale: string }) {
  const t = useTranslations("Onboarding.consent");
  const [state, action, pending] = useActionState(acceptTerms, initial);
  const errorId = "consent-error";

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          name="agree"
          value="yes"
          required
          aria-invalid={state.error === "must_agree" ? true : undefined}
          aria-describedby={state.error ? errorId : undefined}
          className="mt-1 size-5 shrink-0 accent-primary"
        />
        <span>{t("agree")}</span>
      </label>
      {state.error && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {t(`errors.${state.error}`)}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? t("working") : t("submit")}
      </Button>
    </form>
  );
}
