import { describe, expect, it, vi } from "vitest";
import {
  OTP_LIMITS,
  hitRateLimit,
  rateLimitKey,
  type RateLimitDeps,
} from "../../lib/auth/rate-limit";

const secret = "test-secret";

function fakeDeps(result: { data: unknown; error: unknown }) {
  const rpc = vi.fn().mockResolvedValue(result);
  return { rpc, deps: { client: { rpc }, secret } as unknown as RateLimitDeps };
}

describe("rateLimitKey", () => {
  it("is a 64-char hex HMAC, stable for a number", () => {
    const k = rateLimitKey("+962790000001", secret);
    expect(k).toMatch(/^[0-9a-f]{64}$/);
    expect(rateLimitKey("+962790000001", secret)).toBe(k);
  });

  it("differs by number and by secret, and does not contain the number", () => {
    const k = rateLimitKey("+962790000001", secret);
    expect(rateLimitKey("+962790000002", secret)).not.toBe(k);
    expect(rateLimitKey("+962790000001", "other-secret")).not.toBe(k);
    expect(k).not.toContain("962790000001");
  });

  it("accepts a normalised email, distinct from other addresses", () => {
    const k = rateLimitKey("owner@example.com", secret);
    expect(k).toMatch(/^[0-9a-f]{64}$/);
    expect(rateLimitKey("other@example.com", secret)).not.toBe(k);
  });

  it("refuses numbers that are not E.164, unnormalised emails and an empty secret", () => {
    expect(() => rateLimitKey("Owner@Example.com", secret)).toThrow();
    expect(() => rateLimitKey(" owner@example.com", secret)).toThrow();
    expect(() => rateLimitKey("0790000001", secret)).toThrow();
    expect(() => rateLimitKey("+962 79 000 0001", secret)).toThrow();
    expect(() => rateLimitKey("+962790000001", "")).toThrow();
  });
});

describe("hitRateLimit", () => {
  it("sends the hashed key and the kind's limits", async () => {
    const { rpc, deps } = fakeDeps({ data: true, error: null });
    await expect(hitRateLimit("otp_send", "+971500000001", deps)).resolves.toBe(
      true,
    );
    expect(rpc).toHaveBeenCalledWith("auth_rate_limit_hit", {
      p_key_hash: rateLimitKey("+971500000001", secret),
      p_kind: "otp_send",
      p_max: OTP_LIMITS.otp_send.max,
      p_window: "1 hour",
    });
  });

  it("returns false when over the limit", async () => {
    const { deps } = fakeDeps({ data: false, error: null });
    await expect(
      hitRateLimit("otp_verify", "+971500000001", deps),
    ).resolves.toBe(false);
  });

  it("fails closed when the check errors or returns nothing", async () => {
    await expect(
      hitRateLimit(
        "otp_send",
        "+971500000001",
        fakeDeps({ data: null, error: { message: "x" } }).deps,
      ),
    ).rejects.toThrow("rate limit check failed");
    await expect(
      hitRateLimit(
        "otp_send",
        "+971500000001",
        fakeDeps({ data: null, error: null }).deps,
      ),
    ).rejects.toThrow("rate limit check failed");
  });

  it("allows 5 per hour for sends and checks", () => {
    expect(OTP_LIMITS.otp_send).toEqual({ max: 5, window: "1 hour" });
    expect(OTP_LIMITS.otp_verify).toEqual({ max: 5, window: "1 hour" });
  });
});
