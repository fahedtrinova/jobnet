import { z } from "zod";

/**
 * Environment values that may reach the browser. Next inlines `NEXT_PUBLIC_*`
 * only when referenced literally, so each one is read by name below.
 * Never add a secret here.
 */
const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
});

export type PublicEnv = z.infer<typeof publicSchema>;

let cached: PublicEnv | undefined;

/** Validated public env. Throws a readable error naming each bad variable. */
export function publicEnv(): PublicEnv {
  cached ??= parseEnv(publicSchema, {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
  });
  return cached;
}

export function parseEnv<S extends z.ZodType>(
  schema: S,
  input: Record<string, string | undefined>,
): z.infer<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    // Names only, never values: env may hold secrets.
    const problems = result.error.issues
      .map((i) => `  ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment variables:\n${problems}`);
  }
  return result.data;
}
