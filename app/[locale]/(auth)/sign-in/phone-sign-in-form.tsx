"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { PHONE_COUNTRIES } from "@/lib/auth/phone";
import { initialPhoneSignInState } from "@/lib/auth/phone-sign-in";
import { phoneSignIn } from "./actions";

const fieldClass =
  "h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive";

export function PhoneSignInForm({ locale }: { locale: string }) {
  const t = useTranslations("Auth.phone");
  const [state, action, pending] = useActionState(phoneSignIn, initialPhoneSignInState);
  const error = state.error ? t(`errors.${state.error}`) : null;
  const errorId = "sign-in-error";

  const hidden = (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="country" value={state.country} />
    </>
  );

  if (state.step === "code" && state.phone) {
    return (
      <form action={action} className="flex flex-col gap-4" noValidate>
        {hidden}
        <input type="hidden" name="e164" value={state.phone} />
        <p className="text-muted-foreground" aria-live="polite">
          {t.rich("codeSentTo", {
            phone: () => (
              <bdi dir="ltr" className="font-medium text-foreground">
                {state.phone}
              </bdi>
            ),
          })}
        </p>
        <div className="flex flex-col gap-2">
          <label htmlFor="code" className="text-sm font-medium">
            {t("codeLabel")}
          </label>
          <input
            id="code"
            name="code"
            type="text"
            dir="ltr"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9٠-٩۰-۹]*"
            maxLength={6}
            required
            autoFocus
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className={`${fieldClass} text-center tracking-[0.5em]`}
          />
        </div>
        {error && (
          <p id={errorId} role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" name="intent" value="verify" size="lg" className="h-11" disabled={pending}>
          {pending ? t("working") : t("verify")}
        </Button>
        <div className="flex flex-wrap justify-between gap-2">
          <Button type="submit" name="intent" value="resend" variant="link" formNoValidate disabled={pending}>
            {t("resend")}
          </Button>
          <Button type="submit" name="intent" value="change" variant="link" formNoValidate disabled={pending}>
            {t("changeNumber")}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <div className="flex flex-col gap-2">
        <label htmlFor="country" className="text-sm font-medium">
          {t("countryLabel")}
        </label>
        {/* Keyed so the form reset after an action keeps the chosen country. */}
        <select key={state.country} id="country" name="country" defaultValue={state.country} className={fieldClass}>
          {PHONE_COUNTRIES.map((c) => (
            <option key={c} value={c}>
              {t(`countries.${c}`)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="phone" className="text-sm font-medium">
          {t("phoneLabel")}
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          dir="ltr"
          inputMode="tel"
          autoComplete="tel"
          required
          defaultValue={state.typed ?? ""}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : "phone-hint"}
          className={`${fieldClass} text-start`}
        />
        <p id="phone-hint" className="text-sm text-muted-foreground">
          {t("phoneHint")}
        </p>
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" name="intent" value="send" size="lg" className="h-11" disabled={pending}>
        {pending ? t("working") : t("send")}
      </Button>
    </form>
  );
}
