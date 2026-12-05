import { parsePhone, PHONE_COUNTRIES, toAsciiDigits, type PhoneCountry, type PhoneError } from "./phone";
import type { RateLimitKind } from "./rate-limit";

/**
 * Phone sign-in in two steps: send a code, then check it. Pure logic with its
 * dependencies passed in, so it can be unit tested; the server action in
 * app/[locale]/(auth)/sign-in/actions.ts wires in Supabase and the rate limiter.
 *
 * Errors never say whether a number has an account (no enumeration).
 */
export type PhoneSignInError = PhoneError | "too_many" | "unavailable" | "invalid_code";

export type PhoneSignInState = {
  step: "phone" | "code";
  country: PhoneCountry;
  /** E.164, set once a code was sent. */
  phone?: string;
  /** What the user typed, echoed back so the form keeps it after an error. */
  typed?: string;
  error?: PhoneSignInError;
  /** True right after a code was (re)sent. */
  sent?: boolean;
};

export type PhoneSignInDeps = {
  /** Subject: the E.164 number, or the client IP for the `*_ip` kinds. */
  hitRateLimit: (kind: RateLimitKind, subject: string) => Promise<boolean>;
  /** The visitor's IP (clientIp), checked before the number. */
  ip: string;
  sendOtp: (phoneE164: string) => Promise<{ ok: boolean }>;
  verifyOtp: (phoneE164: string, code: string) => Promise<{ ok: boolean }>;
};

export const initialPhoneSignInState: PhoneSignInState = { step: "phone", country: "JO" };

/** Result: a new form state, or `signedIn` once the code was accepted. */
export type PhoneSignInResult = { signedIn: true } | { signedIn: false; state: PhoneSignInState };

function field(form: FormData, name: string): string {
  const v = form.get(name);
  return typeof v === "string" ? v : "";
}

function readCountry(form: FormData): PhoneCountry {
  const c = field(form, "country");
  return (PHONE_COUNTRIES as readonly string[]).includes(c) ? (c as PhoneCountry) : "JO";
}

const stay = (state: PhoneSignInState): PhoneSignInResult => ({ signedIn: false, state });

export async function phoneSignInStep(form: FormData, deps: PhoneSignInDeps): Promise<PhoneSignInResult> {
  const intent = field(form, "intent");
  const country = readCountry(form);

  if (intent === "change") return stay({ step: "phone", country });

  // "send" reads the typed number; "resend" and "verify" re-check the number
  // carried from step one, since a hidden field can be edited by the client.
  const raw = intent === "send" ? field(form, "phone") : field(form, "e164");
  const parsed = parsePhone(raw, country);
  if (!parsed.ok) return stay({ step: "phone", country, typed: raw, error: parsed.error });
  const phone = parsed.e164;
  const codeStep = { step: "code" as const, country: parsed.country, phone };

  // Where to go back to when sending fails: the number form, or the code form on resend.
  const sendStep: PhoneSignInState =
    intent === "send" ? { step: "phone", country, typed: raw } : codeStep;

  try {
    if (intent === "send" || intent === "resend") {
      if (!(await deps.hitRateLimit("otp_send_ip", deps.ip)) || !(await deps.hitRateLimit("otp_send", phone)))
        return stay({ ...sendStep, error: "too_many" });
      const { ok } = await deps.sendOtp(phone);
      return stay(ok ? { ...codeStep, sent: true } : { ...sendStep, error: "unavailable" });
    }

    if (intent === "verify") {
      const code = toAsciiDigits(field(form, "code")).replace(/\s/g, "");
      if (!/^\d{6}$/.test(code)) return stay({ ...codeStep, error: "invalid_code" });
      if (!(await deps.hitRateLimit("otp_verify_ip", deps.ip)) || !(await deps.hitRateLimit("otp_verify", phone)))
        return stay({ ...codeStep, error: "too_many" });
      const { ok } = await deps.verifyOtp(phone, code);
      return ok ? { signedIn: true } : stay({ ...codeStep, error: "invalid_code" });
    }
  } catch {
    // Rate limiter or Auth unreachable: fail closed with a generic message.
    return stay({ ...(intent === "verify" ? codeStep : sendStep), error: "unavailable" });
  }

  return stay({ step: "phone", country });
}
