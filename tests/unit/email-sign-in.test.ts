import { describe, expect, it, vi } from "vitest";
import { confirmPageUrl, isConfirmType, isTokenHash, normaliseEmail } from "@/lib/auth/email";
import { emailSignInStep, type EmailSignInDeps, type StaffLookup } from "@/lib/auth/email-sign-in";
import { sendEmail } from "@/lib/notify/email";

const HASH = "a".repeat(56);

function deps(user: StaffLookup, over: Partial<EmailSignInDeps> = {}): EmailSignInDeps {
  return {
    hitRateLimit: vi.fn(async () => true),
    ip: "203.0.113.7",
    findUser: vi.fn(async () => user),
    generateLink: vi.fn(async () => HASH),
    sendEmail: vi.fn(async () => ({ status: "disabled" })),
    siteUrl: "https://jobnet.example",
    message: (url) => ({ subject: "Sign in", text: `Link: ${url}` }),
    ...over,
  };
}

const admin: StaffLookup = { role: "admin", status: "active" };

describe("normaliseEmail", () => {
  it("trims and lower-cases", () => expect(normaliseEmail("  Ops@Acme.JO ")).toBe("ops@acme.jo"));
  it("rejects junk", () => {
    expect(normaliseEmail("")).toBeNull();
    expect(normaliseEmail("not an email")).toBeNull();
    expect(normaliseEmail("a@b")).toBeNull();
  });
});

describe("confirm link parts", () => {
  it("accepts only magiclink and invite", () => {
    expect(isConfirmType("magiclink")).toBe(true);
    expect(isConfirmType("invite")).toBe(true);
    expect(isConfirmType("recovery")).toBe(false);
    expect(isConfirmType(undefined)).toBe(false);
  });
  it("accepts only hex token hashes", () => {
    expect(isTokenHash(HASH)).toBe(true);
    expect(isTokenHash("abc")).toBe(false);
    expect(isTokenHash(`${HASH}&x=1`)).toBe(false);
  });
  it("builds the confirm page URL on the site", () => {
    expect(confirmPageUrl("https://jobnet.example", "ar", HASH, "magiclink")).toBe(
      `https://jobnet.example/ar/sign-in/confirm?token_hash=${HASH}&type=magiclink`,
    );
  });
});

describe("emailSignInStep", () => {
  it("sends an active admin a link to the confirm page", async () => {
    const d = deps(admin);
    const r = await emailSignInStep(" Admin@Jobnet.dev ", "en", d);
    expect(r).toEqual({ sent: true });
    expect(d.hitRateLimit).toHaveBeenNthCalledWith(1, "email_link_ip", "203.0.113.7");
    expect(d.hitRateLimit).toHaveBeenNthCalledWith(2, "email_link", "admin@jobnet.dev");
    expect(d.generateLink).toHaveBeenCalledWith("admin@jobnet.dev");
    expect(d.sendEmail).toHaveBeenCalledWith({
      to: "admin@jobnet.dev",
      subject: "Sign in",
      text: `Link: https://jobnet.example/en/sign-in/confirm?token_hash=${HASH}&type=magiclink`,
    });
  });

  it("sends an employer member a link", async () => {
    const d = deps({ role: "employer_member", status: "active" });
    expect(await emailSignInStep("hr@acme.jo", "ar", d)).toEqual({ sent: true });
    expect(d.sendEmail).toHaveBeenCalledOnce();
  });

  it.each([
    ["unknown address", null],
    ["seeker", { role: "seeker", status: "active" }],
    ["suspended admin", { role: "admin", status: "suspended" }],
    ["auth user without profile", { role: null, status: null }],
  ] as const)("answers the same for a %s but makes no link", async (_label, user) => {
    const d = deps(user);
    expect(await emailSignInStep("x@acme.jo", "en", d)).toEqual({ sent: true });
    expect(d.generateLink).not.toHaveBeenCalled();
    expect(d.sendEmail).not.toHaveBeenCalled();
  });

  it("rejects an invalid email before counting it", async () => {
    const d = deps(admin);
    expect(await emailSignInStep("nope", "en", d)).toEqual({ typed: "nope", error: "invalid_email" });
    expect(d.hitRateLimit).not.toHaveBeenCalled();
  });

  it("stops at the rate limit before looking up the address", async () => {
    const d = deps(admin, { hitRateLimit: vi.fn(async () => false) });
    expect(await emailSignInStep("a@acme.jo", "en", d)).toEqual({ typed: "a@acme.jo", error: "too_many" });
    expect(d.findUser).not.toHaveBeenCalled();
  });

  it("fails closed when a dependency throws", async () => {
    const d = deps(admin, { findUser: vi.fn(async () => { throw new Error("db down"); }) });
    expect(await emailSignInStep("a@acme.jo", "en", d)).toEqual({ typed: "a@acme.jo", error: "unavailable" });
  });

  it("reports unavailable when Auth can't make a link", async () => {
    const d = deps(admin, { generateLink: vi.fn(async () => null) });
    expect(await emailSignInStep("a@acme.jo", "en", d)).toEqual({ typed: "a@acme.jo", error: "unavailable" });
    expect(d.sendEmail).not.toHaveBeenCalled();
  });
});

describe("sendEmail", () => {
  const email = { to: "a@acme.jo", subject: "s", text: "t" };
  it("does nothing while the kill switch is off", async () => {
    expect(await sendEmail(email, { enabled: false })).toEqual({ status: "disabled" });
  });
  it("refuses to pretend when switched on without a provider", async () => {
    await expect(sendEmail(email, { enabled: true })).rejects.toThrow(/not configured/);
  });
});
