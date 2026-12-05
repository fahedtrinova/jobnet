import { isIP } from "node:net";

/**
 * The visitor's IP for per-IP rate limits (review S1), from the headers the
 * host sets: `x-real-ip`, else the first `x-forwarded-for` entry. On Vercel
 * both are written by the platform; behind another proxy they must be too,
 * or a client could pick its own bucket (DECISIONS, 2026-12-05 per-IP limits).
 *
 * IPv6 addresses are cut to their /64, since one subscriber usually holds a
 * whole /64. IPv4-mapped IPv6 becomes plain IPv4. Missing or malformed
 * headers give UNKNOWN_IP, one bucket shared by every such request.
 */
export const UNKNOWN_IP = "unknown";

type HeaderSource = { get(name: string): string | null };

export function clientIp(headers: HeaderSource): string {
  const real = headers.get("x-real-ip")?.trim();
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  for (const candidate of [real, forwarded]) {
    if (candidate) {
      const ip = normaliseIp(candidate);
      if (ip) return ip;
    }
  }
  return UNKNOWN_IP;
}

/** A canonical IPv4 address or IPv6 /64 prefix ("2001:db8:0:1::/64"), or null. */
export function normaliseIp(raw: string): string | null {
  const ip = raw.replace(/^\[|\]$/g, "").replace(/%.*$/, "");
  const kind = isIP(ip);
  if (kind === 4) return ip;
  if (kind !== 6) return null;
  const groups = expandIpv6(ip.toLowerCase());
  if (!groups) return null;
  // ::ffff:a.b.c.d (IPv4-mapped)
  if (groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff)
    return [groups[6] >> 8, groups[6] & 255, groups[7] >> 8, groups[7] & 255].join(".");
  return groups.slice(0, 4).map((g) => g.toString(16)).join(":") + "::/64";
}

function expandIpv6(ip: string): number[] | null {
  let text = ip;
  // A trailing dotted IPv4 part counts as two groups.
  const v4 = text.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) {
    const [a, b, c, d] = v4[1].split(".").map(Number);
    text = text.slice(0, -v4[1].length) + ((a << 8) | b).toString(16) + ":" + ((c << 8) | d).toString(16);
  }
  const [head, tail] = text.split("::");
  const part = (s: string | undefined) => (s ? s.split(":").map((h) => parseInt(h, 16)) : []);
  const left = part(head);
  const right = part(tail);
  const fill = text.includes("::") ? 8 - left.length - right.length : 0;
  const groups = [...left, ...Array<number>(Math.max(fill, 0)).fill(0), ...right];
  return groups.length === 8 && groups.every((g) => Number.isInteger(g) && g >= 0 && g <= 0xffff) ? groups : null;
}
