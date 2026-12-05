import { fullNameSchema } from "@/lib/employer/forms";
import { normaliseEmail } from "@/lib/auth/email";

/**
 * Creating an admin outside the app: the only way an admin account comes to
 * exist on a hosted project (staging, production) where the seed never runs.
 * Admins promoting other admins in the app comes later (brief section 4).
 *
 * Refuses an address that already has an account, so it never silently turns
 * a seeker or employer member into an admin.
 */
export type BootstrapDeps = {
  /** The existing account for this email, if any. */
  findAccount: (email: string) => Promise<{ role: string | null; status: string | null } | null>;
  /** Creates a confirmed email account (no password) and returns its id. */
  createUser: (email: string, locale: "ar" | "en") => Promise<string>;
  /** Turns the new account's seeker profile into an admin one; false if no row changed. */
  promote: (userId: string, email: string, fullName: string, locale: "ar" | "en") => Promise<boolean>;
  deleteUser: (userId: string) => Promise<unknown>;
};

export type BootstrapResult =
  | { status: "created"; email: string; userId: string }
  | { status: "already_admin"; email: string }
  | { status: "error"; message: string };

export async function bootstrapAdmin(
  input: { email: string; fullName: string; locale?: string },
  deps: BootstrapDeps,
): Promise<BootstrapResult> {
  const email = normaliseEmail(input.email);
  if (!email) return { status: "error", message: "Not a valid email address." };
  const name = fullNameSchema.safeParse(input.fullName);
  if (!name.success) return { status: "error", message: "Give a full name (2 to 100 characters)." };
  const locale = input.locale ?? "en";
  if (locale !== "ar" && locale !== "en") return { status: "error", message: "Locale must be ar or en." };

  const existing = await deps.findAccount(email);
  if (existing) {
    if (existing.role === "admin" && existing.status === "active") return { status: "already_admin", email };
    return { status: "error", message: "That email already has a non-admin account; it is not promoted." };
  }

  const userId = await deps.createUser(email, locale);
  let promoted = false;
  try {
    promoted = await deps.promote(userId, email, name.data, locale);
  } finally {
    if (!promoted) await deps.deleteUser(userId);
  }
  if (!promoted) return { status: "error", message: "The new account had no seeker profile to promote; removed it." };
  return { status: "created", email, userId };
}
