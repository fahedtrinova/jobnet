import { describe, expect, it, vi } from "vitest";
import { phoneSignInStep, type PhoneSignInDeps } from "@/lib/auth/phone-sign-in";

function form(fields: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
}

function deps(over: Partial<PhoneSignInDeps> = {}): PhoneSignInDeps {
  return {
    hitRateLimit: vi.fn(async () => true),
    ip: "203.0.113.7",
    sendOtp: vi.fn(async () => ({ ok: true })),
    verifyOtp: vi.fn(async () => ({ ok: true })),
    ...over,
  };
}

const JO = "+962790000001";

describe("phoneSignInStep: send", () => {
  it("normalises the number, counts the send and moves to the code step", async () => {
    const d = deps();
    const r = await phoneSignInStep(form({ intent: "send", country: "JO", phone: "079 000 0001" }), d);
    expect(r).toEqual({ signedIn: false, state: { step: "code", country: "JO", phone: JO, sent: true } });
    expect(d.hitRateLimit).toHaveBeenNthCalledWith(1, "otp_send_ip", "203.0.113.7");
    expect(d.hitRateLimit).toHaveBeenNthCalledWith(2, "otp_send", JO);
    expect(d.sendOtp).toHaveBeenCalledWith(JO);
  });

  it("rejects an invalid number without sending, keeping what was typed", async () => {
    const d = deps();
    const r = await phoneSignInStep(form({ intent: "send", country: "AE", phone: "0791234567" }), d);
    expect(r).toEqual({ signedIn: false, state: { step: "phone", country: "AE", typed: "0791234567", error: "invalid_ae" } });
    expect(d.hitRateLimit).not.toHaveBeenCalled();
    expect(d.sendOtp).not.toHaveBeenCalled();
  });

  it("stops at the rate limit without sending", async () => {
    const d = deps({ hitRateLimit: vi.fn(async () => false) });
    const r = await phoneSignInStep(form({ intent: "send", country: "JO", phone: "0790000001" }), d);
    expect(r.signedIn).toBe(false);
    if (!r.signedIn) expect(r.state).toMatchObject({ step: "phone", error: "too_many" });
    expect(d.sendOtp).not.toHaveBeenCalled();
  });

  it("stops at the per-IP limit before counting the number", async () => {
    const d = deps({ hitRateLimit: vi.fn(async (kind: string) => kind !== "otp_send_ip") });
    const r = await phoneSignInStep(form({ intent: "send", country: "JO", phone: "0790000001" }), d);
    if (!r.signedIn) expect(r.state).toMatchObject({ step: "phone", error: "too_many" });
    expect(d.hitRateLimit).toHaveBeenCalledTimes(1);
    expect(d.sendOtp).not.toHaveBeenCalled();
  });

  it("gives a generic error when Auth refuses or the limiter throws", async () => {
    for (const d of [
      deps({ sendOtp: vi.fn(async () => ({ ok: false })) }),
      deps({ hitRateLimit: vi.fn(async () => { throw new Error("no key"); }) }),
    ]) {
      const r = await phoneSignInStep(form({ intent: "send", country: "JO", phone: "0790000001" }), d);
      if (!r.signedIn) expect(r.state).toMatchObject({ step: "phone", error: "unavailable" });
    }
  });

  it("an international number picks its own country", async () => {
    const r = await phoneSignInStep(form({ intent: "send", country: "JO", phone: "00971 50 000 0001" }), deps());
    if (!r.signedIn) expect(r.state).toMatchObject({ step: "code", country: "AE", phone: "+971500000001" });
  });
});

describe("phoneSignInStep: verify", () => {
  it("signs in with the right code, accepting Arabic digits", async () => {
    const d = deps();
    const r = await phoneSignInStep(form({ intent: "verify", country: "JO", e164: JO, code: "١٢٣ ٤٥٦" }), d);
    expect(r).toEqual({ signedIn: true });
    expect(d.hitRateLimit).toHaveBeenNthCalledWith(1, "otp_verify_ip", "203.0.113.7");
    expect(d.hitRateLimit).toHaveBeenNthCalledWith(2, "otp_verify", JO);
    expect(d.verifyOtp).toHaveBeenCalledWith(JO, "123456");
  });

  it("rejects a malformed code without spending an attempt", async () => {
    const d = deps();
    const r = await phoneSignInStep(form({ intent: "verify", country: "JO", e164: JO, code: "12345" }), d);
    if (!r.signedIn) expect(r.state).toEqual({ step: "code", country: "JO", phone: JO, error: "invalid_code" });
    expect(d.hitRateLimit).not.toHaveBeenCalled();
  });

  it("a wrong code stays on the code step", async () => {
    const r = await phoneSignInStep(
      form({ intent: "verify", country: "JO", e164: JO, code: "000000" }),
      deps({ verifyOtp: vi.fn(async () => ({ ok: false })) }),
    );
    if (!r.signedIn) expect(r.state).toMatchObject({ step: "code", error: "invalid_code" });
  });

  it("stops at the rate limit without checking the code", async () => {
    const d = deps({ hitRateLimit: vi.fn(async () => false) });
    const r = await phoneSignInStep(form({ intent: "verify", country: "JO", e164: JO, code: "123456" }), d);
    if (!r.signedIn) expect(r.state).toMatchObject({ step: "code", error: "too_many" });
    expect(d.verifyOtp).not.toHaveBeenCalled();
  });

  it("re-checks the carried number: a tampered one is refused", async () => {
    const d = deps();
    const r = await phoneSignInStep(form({ intent: "verify", country: "JO", e164: "+15555550100", code: "123456" }), d);
    if (!r.signedIn) expect(r.state).toMatchObject({ step: "phone", error: "unsupported_country" });
    expect(d.verifyOtp).not.toHaveBeenCalled();
  });
});

describe("phoneSignInStep: resend and change", () => {
  it("resend counts against the send limit and stays on the code step", async () => {
    const d = deps({ hitRateLimit: vi.fn(async () => false) });
    const r = await phoneSignInStep(form({ intent: "resend", country: "JO", e164: JO }), d);
    if (!r.signedIn) expect(r.state).toEqual({ step: "code", country: "JO", phone: JO, error: "too_many" });
  });

  it("change goes back to the number step", async () => {
    const r = await phoneSignInStep(form({ intent: "change", country: "AE", e164: JO }), deps());
    expect(r).toEqual({ signedIn: false, state: { step: "phone", country: "AE" } });
  });
});
