import { describe, expect, it } from "vitest";
import { parsePhone } from "../../lib/auth/phone";

const ok = (e164: string, country: "JO" | "AE") => ({
  ok: true,
  e164,
  country,
});
const err = (error: string) => ({ ok: false, error });

describe("parsePhone: Jordan", () => {
  it.each([
    ["0790000001", "+962790000001"],
    ["079 000 0001", "+962790000001"],
    ["077-000-0001", "+962770000001"],
    ["780000001", "+962780000001"],
    ["+962790000001", "+962790000001"],
    ["+962 79 000 0001", "+962790000001"],
    ["00962790000001", "+962790000001"],
    ["+962 079 000 0001", "+962790000001"],
    ["٠٧٩٠٠٠٠٠٠١", "+962790000001"],
    ["۰۷۹۰۰۰۰۰۰۱", "+962790000001"],
  ])("accepts %s", (input, e164) => {
    expect(parsePhone(input, "JO")).toEqual(ok(e164, "JO"));
  });

  it.each([
    "0760000001",
    "079000001",
    "07900000011",
    "0650000001",
    "+96279000000",
    "07900x0001",
    "+962+790000001",
  ])("rejects %s", (input) => {
    expect(parsePhone(input, "JO")).toEqual(err("invalid_jo"));
  });
});

describe("parsePhone: UAE", () => {
  it.each([
    ["0500000001", "+971500000001"],
    ["050 000 0001", "+971500000001"],
    ["0520000001", "+971520000001"],
    ["0580000001", "+971580000001"],
    ["0590000001", "+971590000001"],
    ["+971500000001", "+971500000001"],
    ["00971 50 000 0001", "+971500000001"],
  ])("accepts %s", (input, e164) => {
    expect(parsePhone(input, "AE")).toEqual(ok(e164, "AE"));
  });

  it.each([
    "0510000001",
    "0530000001",
    "0570000001",
    "0400000001",
    "050000001",
  ])("rejects %s", (input) => {
    expect(parsePhone(input, "AE")).toEqual(err("invalid_ae"));
  });
});

describe("parsePhone: across countries", () => {
  it("lets an international number pick its own country", () => {
    expect(parsePhone("+971500000001", "JO")).toEqual(
      ok("+971500000001", "AE"),
    );
    expect(parsePhone("+962790000001", "AE")).toEqual(
      ok("+962790000001", "JO"),
    );
  });

  it("checks an international number against its own country's rules", () => {
    expect(parsePhone("+971790000001", "JO")).toEqual(err("invalid_ae"));
  });

  it("reads a local number by the selected country", () => {
    expect(parsePhone("0790000001", "AE")).toEqual(err("invalid_ae"));
    expect(parsePhone("0500000001", "JO")).toEqual(err("invalid_jo"));
  });

  it("rejects other countries and empty input", () => {
    expect(parsePhone("+966500000001", "JO")).toEqual(
      err("unsupported_country"),
    );
    expect(parsePhone("+1 202 555 0100", "AE")).toEqual(
      err("unsupported_country"),
    );
    expect(parsePhone("   ", "JO")).toEqual(err("empty"));
  });
});
