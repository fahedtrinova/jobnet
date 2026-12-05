import { describe, expect, it, vi } from "vitest";
import { inviteStep, TEAM_LIMIT, type InviteDeps } from "@/lib/employer/invite";
import { employerSchema, firstBadField, fullNameSchema, text } from "@/lib/employer/forms";

const HASH = "c".repeat(56);
const USER = "22222222-2222-4222-8222-222222222222";

function deps(over: Partial<InviteDeps> = {}): InviteDeps {
  return {
    accountExists: vi.fn(async () => false),
    team: vi.fn(async () => ({ size: 0, hasOwner: false })),
    generateInvite: vi.fn(async () => ({ userId: USER, tokenHash: HASH })),
    attach: vi.fn(async () => undefined),
    deleteUser: vi.fn(async () => ({})),
    sendEmail: vi.fn(async () => ({ status: "disabled" as const })),
    showLinkWhenEmailOff: true,
    siteUrl: "https://jobnet.example",
    message: (url) => ({ subject: "Invite", text: `Join: ${url}` }),
    ...over,
  };
}

const link = (locale: string) => `https://jobnet.example/${locale}/sign-in/confirm?token_hash=${HASH}&type=invite`;

describe("inviteStep", () => {
  it("invites a new owner and, with email off in dev, hands back the link", async () => {
    const d = deps();
    const r = await inviteStep(" Owner@Acme.JO ", "owner", "ar", d);
    expect(r).toEqual({ invited: "owner@acme.jo", link: link("ar") });
    expect(d.generateInvite).toHaveBeenCalledWith("owner@acme.jo");
    expect(d.attach).toHaveBeenCalledWith(USER, "owner@acme.jo");
    expect(d.sendEmail).toHaveBeenCalledWith({ to: "owner@acme.jo", subject: "Invite", text: `Join: ${link("ar")}` });
    expect(d.deleteUser).not.toHaveBeenCalled();
  });

  it("never returns the link when the email was sent", async () => {
    const d = deps({ sendEmail: vi.fn(async () => ({ status: "sent" as const })) });
    expect(await inviteStep("mate@acme.jo", "member", "en", d)).toEqual({ invited: "mate@acme.jo" });
  });

  it("with email off and links hidden (production), fails and deletes the new account", async () => {
    const d = deps({ showLinkWhenEmailOff: false });
    const r = await inviteStep("mate@acme.jo", "member", "en", d);
    expect(r).toEqual({ typed: "mate@acme.jo", error: "email_off" });
    expect(d.deleteUser).toHaveBeenCalledWith(USER);
  });

  it("rejects a bad address before touching anything", async () => {
    const d = deps();
    expect(await inviteStep("not-an-email", "member", "en", d)).toEqual({ typed: "not-an-email", error: "invalid_email" });
    expect(d.accountExists).not.toHaveBeenCalled();
    expect(d.generateInvite).not.toHaveBeenCalled();
  });

  it("rejects an address that already has an account", async () => {
    const d = deps({ accountExists: vi.fn(async () => true) });
    expect(await inviteStep("taken@acme.jo", "member", "en", d)).toMatchObject({ error: "exists" });
    expect(d.generateInvite).not.toHaveBeenCalled();
  });

  it(`refuses a team that already has ${TEAM_LIMIT} members`, async () => {
    const d = deps({ team: vi.fn(async () => ({ size: TEAM_LIMIT, hasOwner: true })) });
    expect(await inviteStep("fourth@acme.jo", "member", "en", d)).toMatchObject({ error: "team_full" });
    expect(d.generateInvite).not.toHaveBeenCalled();
  });

  it("refuses a second owner, but lets a member join a team with an owner", async () => {
    const team = vi.fn(async () => ({ size: 1, hasOwner: true }));
    expect(await inviteStep("boss2@acme.jo", "owner", "en", deps({ team }))).toMatchObject({ error: "has_owner" });
    expect(await inviteStep("mate@acme.jo", "member", "en", deps({ team }))).toMatchObject({ invited: "mate@acme.jo" });
  });

  it("reports unavailable when the account can't be created", async () => {
    const d = deps({ generateInvite: vi.fn(async () => null) });
    expect(await inviteStep("mate@acme.jo", "member", "en", d)).toMatchObject({ error: "unavailable" });
    expect(d.deleteUser).not.toHaveBeenCalled();
  });

  it("deletes the new account when attaching fails", async () => {
    const d = deps({ attach: vi.fn(async () => { throw new Error("attach failed"); }) });
    expect(await inviteStep("mate@acme.jo", "member", "en", d)).toMatchObject({ error: "unavailable" });
    expect(d.deleteUser).toHaveBeenCalledWith(USER);
    expect(d.sendEmail).not.toHaveBeenCalled();
  });

  it("deletes the new account when sending throws, and survives a failing delete", async () => {
    const d = deps({
      sendEmail: vi.fn(async () => { throw new Error("smtp down"); }),
      deleteUser: vi.fn(async () => { throw new Error("delete failed"); }),
    });
    expect(await inviteStep("mate@acme.jo", "member", "en", d)).toMatchObject({ error: "unavailable" });
    expect(d.deleteUser).toHaveBeenCalledWith(USER);
  });

  it("reports unavailable when a lookup throws, with nothing to clean up", async () => {
    const d = deps({ accountExists: vi.fn(async () => { throw new Error("db down"); }) });
    expect(await inviteStep("mate@acme.jo", "member", "en", d)).toMatchObject({ error: "unavailable" });
    expect(d.deleteUser).not.toHaveBeenCalled();
  });
});

describe("employer forms", () => {
  const ok = { name: "Petra Trading", country: "JO", industry: "", website: "" };

  it("accepts a minimal employer and turns blank optionals into null", () => {
    expect(employerSchema.parse({ ...ok, name: "  Petra Trading " })).toEqual({
      name: "Petra Trading",
      country: "JO",
      industry: null,
      website: null,
    });
  });

  it("accepts http(s) websites only", () => {
    expect(employerSchema.safeParse({ ...ok, website: "https://petra.example.jo/about" }).success).toBe(true);
    for (const website of ["petra.jo", "ftp://petra.jo", "https://petra", "javascript:alert(1)"]) {
      expect(employerSchema.safeParse({ ...ok, website }).success, website).toBe(false);
    }
  });

  it("rejects other countries and short names, naming the first bad field", () => {
    const country = employerSchema.safeParse({ ...ok, country: "SA" });
    expect(country.success).toBe(false);
    if (!country.success) expect(firstBadField(country.error)).toBe("country");
    const name = employerSchema.safeParse({ ...ok, name: " P " });
    if (!name.success) expect(firstBadField(name.error)).toBe("name");
    expect(name.success).toBe(false);
  });

  it("full name: 2 to 100 characters after trimming, Arabic included", () => {
    expect(fullNameSchema.parse("  ليلى الحسن ")).toBe("ليلى الحسن");
    expect(fullNameSchema.safeParse(" a ").success).toBe(false);
    expect(fullNameSchema.safeParse("x".repeat(101)).success).toBe(false);
  });

  it("text() reads strings and ignores files or missing fields", () => {
    const form = new FormData();
    form.set("name", "Petra");
    form.set("file", new Blob(["x"]));
    expect(text(form, "name")).toBe("Petra");
    expect(text(form, "file")).toBe("");
    expect(text(form, "missing")).toBe("");
  });
});
