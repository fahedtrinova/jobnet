import "server-only";
import { z } from "zod";
import { parseEnv } from "./public";

const flag = z
  .enum(["true", "false", "1", "0", ""])
  .optional()
  .transform((v) => v === "true" || v === "1");

/**
 * Server-only environment. Importing this from a client component fails the
 * build (`server-only`), which keeps the secret key out of browser bundles.
 */
const serverSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(1).optional(),
  EMBEDDINGS_PROVIDER: z.enum(["fake"]).default("fake"),
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  SENTRY_DSN: z.url().optional(),
  // Notification kill switches: off unless explicitly turned on (brief §7).
  NOTIFY_EMAIL_ENABLED: flag,
  NOTIFY_SMS_ENABLED: flag,
  NOTIFY_WHATSAPP_ENABLED: flag,
  WHATSAPP_MONTHLY_CAP: z.coerce.number().int().nonnegative().default(1000),
  // Dev and preview only: while email is off, show invite links to the
  // inviter instead of failing the invite. Ignored in production.
  DEV_SHOW_INVITE_LINKS: flag,
  VERCEL_ENV: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  cached ??= parseEnv(serverSchema, readServerVars());
  return cached;
}

function readServerVars(): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const key of Object.keys(serverSchema.shape)) {
    // Treat empty strings as unset so a blank line in .env.local means "default".
    out[key] = process.env[key] || undefined;
  }
  return out;
}

/** Throws if the secret key is missing; call only where it is truly needed. */
export function requireSecretKey(): string {
  const key = serverEnv().SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set");
  return key;
}

/** Whether a new invite link may be shown on screen (email off, never in production). */
export function showInviteLinks(): boolean {
  const env = serverEnv();
  return env.DEV_SHOW_INVITE_LINKS && env.VERCEL_ENV !== "production";
}
