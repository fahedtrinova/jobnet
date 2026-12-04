"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { initialEmailSignInState } from "@/lib/auth/email-sign-in";
import { emailSignIn } from "./actions";

const fieldClass =
  "h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive";

export function EmailSignInForm({ locale }: { locale: string }) {
  const t = useTranslations("Auth.email");
  const [state, action, pending] = useActionState(emailSignIn, initialEmailSignInState);
  const error = state.error ? t(`errors.${state.error}`) : null;
  const errorId = "sign-in-error";

  if (state.sent) {
    return (
      <p role="status" className="rounded-lg border bg-muted/40 p-4">
        {t("sent")}
      </p>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <div className="flex flex-col gap-2">
        <label htmlFor="email" className="text-sm font-medium">
          {t("emailLabel")}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          dir="ltr"
          inputMode="email"
          autoComplete="email"
          required
          defaultValue={state.typed ?? ""}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`${fieldClass} text-start`}
        />
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="h-11" disabled={pending}>
        {pending ? t("working") : t("send")}
      </Button>
    </form>
  );
}
