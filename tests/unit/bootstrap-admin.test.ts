import { describe, expect, it, vi } from "vitest";
import { bootstrapAdmin, type BootstrapDeps } from "@/lib/admin/bootstrap";

const USER = "33333333-3333-4333-8333-333333333333";

function deps(over: Partial<BootstrapDeps> = {}): BootstrapDeps {
  return {
    findAccount: vi.fn(async () => null),
    createUser: vi.fn(async () => USER),
    promote: vi.fn(async () => true),
    deleteUser: vi.fn(async () => ({})),
    ...over,
  };
}

describe("bootstrapAdmin", () => {
  it("creates a confirmed account and promotes it, with a normalised email", async () => {
    const d = deps();
    const r = await bootstrapAdmin({ email: " Ops@JobNet.example ", fullName: " Rana Haddad ", locale: "ar" }, d);
    expect(r).toEqual({ status: "created", email: "ops@jobnet.example", userId: USER });
    expect(d.createUser).toHaveBeenCalledWith("ops@jobnet.example", "ar");
    expect(d.promote).toHaveBeenCalledWith(USER, "ops@jobnet.example", "Rana Haddad", "ar");
    expect(d.deleteUser).not.toHaveBeenCalled();
  });

  it("defaults the locale to en and rejects others", async () => {
    const d = deps();
    await bootstrapAdmin({ email: "ops@jobnet.example", fullName: "Rana Haddad" }, d);
    expect(d.createUser).toHaveBeenCalledWith("ops@jobnet.example", "en");
    expect(await bootstrapAdmin({ email: "ops@jobnet.example", fullName: "Rana Haddad", locale: "fr" }, deps()))
      .toMatchObject({ status: "error" });
  });

  it("rejects a bad email or name before touching anything", async () => {
    const d = deps();
    expect(await bootstrapAdmin({ email: "nope", fullName: "Rana Haddad" }, d)).toMatchObject({ status: "error" });
    expect(await bootstrapAdmin({ email: "ops@jobnet.example", fullName: " x " }, d)).toMatchObject({ status: "error" });
    expect(d.findAccount).not.toHaveBeenCalled();
  });

  it("leaves an existing active admin alone", async () => {
    const d = deps({ findAccount: vi.fn(async () => ({ role: "admin", status: "active" })) });
    expect(await bootstrapAdmin({ email: "ops@jobnet.example", fullName: "Rana Haddad" }, d))
      .toEqual({ status: "already_admin", email: "ops@jobnet.example" });
    expect(d.createUser).not.toHaveBeenCalled();
  });

  it.each([
    { role: "seeker", status: "active" },
    { role: "employer_member", status: "active" },
    { role: "admin", status: "suspended" },
    { role: null, status: null },
  ])("never promotes an existing account ($role, $status)", async (account) => {
    const d = deps({ findAccount: vi.fn(async () => account) });
    expect(await bootstrapAdmin({ email: "ops@jobnet.example", fullName: "Rana Haddad" }, d)).toMatchObject({ status: "error" });
    expect(d.createUser).not.toHaveBeenCalled();
    expect(d.promote).not.toHaveBeenCalled();
  });

  it("deletes the new account when promotion changes nothing", async () => {
    const d = deps({ promote: vi.fn(async () => false) });
    expect(await bootstrapAdmin({ email: "ops@jobnet.example", fullName: "Rana Haddad" }, d)).toMatchObject({ status: "error" });
    expect(d.deleteUser).toHaveBeenCalledWith(USER);
  });

  it("deletes the new account when promotion throws, and rethrows", async () => {
    const d = deps({ promote: vi.fn(async () => { throw new Error("db down"); }) });
    await expect(bootstrapAdmin({ email: "ops@jobnet.example", fullName: "Rana Haddad" }, d)).rejects.toThrow("db down");
    expect(d.deleteUser).toHaveBeenCalledWith(USER);
  });
});
