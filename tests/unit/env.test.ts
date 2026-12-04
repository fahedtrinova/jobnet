import { describe, expect, it } from "vitest";
import { z } from "zod";
import { parseEnv } from "../../lib/env/public";

const schema = z.object({ URL: z.url(), KEY: z.string().min(1) });

describe("parseEnv", () => {
  it("returns parsed values", () => {
    expect(parseEnv(schema, { URL: "https://x.supabase.co", KEY: "k" })).toEqual({
      URL: "https://x.supabase.co",
      KEY: "k",
    });
  });

  it("names bad variables without echoing their values", () => {
    const secret = "sb_secret_do_not_print";
    let message = "";
    try {
      parseEnv(schema, { URL: secret, KEY: undefined });
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toMatch(/URL/);
    expect(message).toMatch(/KEY/);
    expect(message).not.toContain(secret);
  });
});
