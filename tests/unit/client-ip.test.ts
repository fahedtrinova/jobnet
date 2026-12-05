import { describe, expect, it } from "vitest";
import { clientIp, normaliseIp, UNKNOWN_IP } from "@/lib/auth/client-ip";

const h = (fields: Record<string, string>) => new Headers(fields);

describe("clientIp", () => {
  it("prefers x-real-ip, then the first x-forwarded-for entry", () => {
    expect(clientIp(h({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.1" }))).toBe("203.0.113.7");
    expect(clientIp(h({ "x-forwarded-for": "198.51.100.1, 10.0.0.1" }))).toBe("198.51.100.1");
  });

  it("skips a malformed x-real-ip and falls back", () => {
    expect(clientIp(h({ "x-real-ip": "not-an-ip", "x-forwarded-for": "198.51.100.1" }))).toBe("198.51.100.1");
  });

  it("shares one bucket when no usable header is present", () => {
    expect(clientIp(h({}))).toBe(UNKNOWN_IP);
    expect(clientIp(h({ "x-forwarded-for": "garbage, 1.2.3.4" }))).toBe(UNKNOWN_IP);
  });
});

describe("normaliseIp", () => {
  it("keeps IPv4 as is", () => {
    expect(normaliseIp("192.0.2.1")).toBe("192.0.2.1");
  });

  it("cuts IPv6 to its /64, whatever the spelling", () => {
    const a = normaliseIp("2001:db8:0:1:aaaa::1");
    expect(a).toBe("2001:db8:0:1::/64");
    expect(normaliseIp("2001:0DB8:0000:0001:bbbb:cccc:dddd:eeee")).toBe(a);
    expect(normaliseIp("[2001:db8:0:1::2]")).toBe(a);
    expect(normaliseIp("fe80::1%eth0")).toBe("fe80:0:0:0::/64");
    expect(normaliseIp("::1")).toBe("0:0:0:0::/64");
  });

  it("turns IPv4-mapped IPv6 into IPv4", () => {
    expect(normaliseIp("::ffff:192.0.2.1")).toBe("192.0.2.1");
    expect(normaliseIp("::ffff:c000:201")).toBe("192.0.2.1");
  });

  it("refuses anything else", () => {
    for (const bad of ["", "unknown", "1.2.3", "300.1.1.1", "2001:db8::/64", "a@b.c"]) expect(normaliseIp(bad)).toBeNull();
  });
});
