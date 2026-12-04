/**
 * Phone numbers for sign-in (S1): Jordan and UAE mobiles only.
 *
 *   JO  +962 7[789] xxx xxxx   local 07[789]xxxxxxx
 *   AE  +971 5[0245689] xxx xxxx   local 05[0245689]xxxxxxx
 *
 * Accepts spaces, dashes, dots and brackets, a `00` prefix for `+`, and
 * Arabic-Indic or Persian digits. The country select decides how a local
 * number is read; a number given in international form decides for itself.
 */
export const PHONE_COUNTRIES = ["JO", "AE"] as const;
export type PhoneCountry = (typeof PHONE_COUNTRIES)[number];

const RULES: Record<PhoneCountry, { code: string; mobile: RegExp }> = {
  JO: { code: "962", mobile: /^7[789]\d{7}$/ },
  AE: { code: "971", mobile: /^5[0245689]\d{7}$/ },
};

/** Error codes; each has a message under `auth.phone.errors` in messages/*.json. */
export type PhoneError =
  "empty" | "unsupported_country" | "invalid_jo" | "invalid_ae";

export type PhoneResult =
  | { ok: true; e164: string; country: PhoneCountry }
  | { ok: false; error: PhoneError };

const DIGIT_BLOCKS = [0x0660, 0x06f0]; // Arabic-Indic, Extended Arabic-Indic (Persian)

/** Replaces Arabic-Indic and Persian digits with ASCII digits. */
export function toAsciiDigits(s: string): string {
  return s.replace(/[٠-٩۰-۹]/g, (ch) => {
    const cp = ch.codePointAt(0)!;
    const base = DIGIT_BLOCKS.find((b) => cp >= b && cp <= b + 9)!;
    return String(cp - base);
  });
}

export function parsePhone(input: string, country: PhoneCountry): PhoneResult {
  let s = toAsciiDigits(input.normalize("NFKC")).replace(/[\s\-.()‎‏]/g, "");
  if (!s) return { ok: false, error: "empty" };
  if (s.startsWith("00")) s = "+" + s.slice(2);
  if (s.startsWith("+")) {
    if (!/^\+\d+$/.test(s)) return { ok: false, error: invalidFor(country) };
    const match = PHONE_COUNTRIES.find((c) =>
      s.startsWith("+" + RULES[c].code),
    );
    if (!match) return { ok: false, error: "unsupported_country" };
    return checkNational(s.slice(1 + RULES[match].code.length), match);
  }
  if (!/^\d+$/.test(s)) return { ok: false, error: invalidFor(country) };
  return checkNational(s.startsWith("0") ? s.slice(1) : s, country);
}

function checkNational(national: string, country: PhoneCountry): PhoneResult {
  // Tolerate the trunk 0 written after the country code (+962 07...).
  const n = national.startsWith("0") ? national.slice(1) : national;
  if (!RULES[country].mobile.test(n))
    return { ok: false, error: invalidFor(country) };
  return { ok: true, e164: `+${RULES[country].code}${n}`, country };
}

function invalidFor(country: PhoneCountry): PhoneError {
  return country === "JO" ? "invalid_jo" : "invalid_ae";
}
