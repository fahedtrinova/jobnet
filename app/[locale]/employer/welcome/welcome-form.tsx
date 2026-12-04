"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { fieldClass } from "@/components/ui/field";
import { saveName, type WelcomeState } from "./actions";

const initial: WelcomeState = {};

export function WelcomeForm({ locale }: { locale: string }) {
  const t = useTranslations("Employer.welcome");
  const [state, action, pending] = useActionState(saveName, initial);
  const errorId = "welcome-error";

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <div className="flex flex-col gap-2">
        <label htmlFor="full_name" className="text-sm font-medium">
          {t("nameLabel")}
        </label>
        <input
          id="full_name"
          name="full_name"
          autoComplete="name"
          required
          maxLength={100}
          defaultValue={state.typed ?? ""}
          aria-invalid={state.error === "invalid_name" ? true : undefined}
          aria-describedby={state.error ? errorId : undefined}
          className={fieldClass}
        />
      </div>
      {state.error && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {t(`errors.${state.error}`)}
        </p>
      )}
      <Button type="submit" size="lg" className="h-11" disabled={pending}>
        {pending ? t("working") : t("submit")}
      </Button>
    </form>
  );
}
