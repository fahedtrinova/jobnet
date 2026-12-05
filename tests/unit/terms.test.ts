import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TERMS_VERSION } from "@/lib/auth/terms";

// private.current_terms_version() (review S2) refuses consents for any other
// version, so the app and the database must name the same one.
describe("TERMS_VERSION", () => {
  it("equals the literal in the latest migration that defines current_terms_version()", () => {
    const dir = join(__dirname, "../../supabase/migrations");
    const defining = readdirSync(dir)
      .filter((f) => f.endsWith(".sql"))
      .sort()
      .map((f) => readFileSync(join(dir, f), "utf8"))
      .filter((sql) => /function\s+private\.current_terms_version\(\)/.test(sql));
    const latest = defining.at(-1) ?? "";
    const match = latest.match(/current_terms_version\(\)[\s\S]*?select\s+'([^']+)'::text/);
    expect(match?.[1]).toBe(TERMS_VERSION);
  });
});
