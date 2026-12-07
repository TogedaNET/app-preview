import { describe, expect, it } from "vitest";
import { hasAge18, isValidEmail, isValidName, validAge, validDate } from "./validation";

describe("isValidEmail", () => {
  it("wants something@domain.tld with no spaces", () => {
    expect(isValidEmail("ana@togeda.net")).toBe(true);
    expect(isValidEmail("ana@togeda")).toBe(false);
    expect(isValidEmail("ana maria@togeda.net")).toBe(false);
    expect(isValidEmail("")).toBe(false);
  });
});

// The password rules moved to `src/lib/validation/password.test.ts` with ticket 1.1, where the
// character class is iOS's exactly and every one of its 30 characters is covered.

describe("isValidName", () => {
  it("wants 3+ letters after trimming, any alphabet, spaces allowed", () => {
    expect(isValidName("Ana")).toBe(true);
    expect(isValidName("  Ana  ")).toBe(true);
    expect(isValidName("Zoë")).toBe(true);
    expect(isValidName("Мария")).toBe(true);
    expect(isValidName("Mary Ann")).toBe(true);
    expect(isValidName("Al")).toBe(false);
    expect(isValidName("Ana2")).toBe(false);
    expect(isValidName("Ana-Maria")).toBe(false);
  });
});

describe("birth dates", () => {
  it("accepts only real calendar days", () => {
    expect(validDate("29", "02", "2024")).toBe(true);
    expect(validDate("29", "02", "2026")).toBe(false);
    expect(validDate("31", "04", "2000")).toBe(false);
    expect(validDate("x", "1", "2000")).toBe(false);
  });
  it("is 18 from the 18th birthday on", () => {
    const now = new Date();
    const y = String(now.getFullYear() - 18);
    const today = [String(now.getDate()), String(now.getMonth() + 1), y] as const;
    const tomorrow = new Date(now.getFullYear() - 18, now.getMonth(), now.getDate() + 1);
    expect(hasAge18(...today)).toBe(true);
    expect(hasAge18(String(tomorrow.getDate()), String(tomorrow.getMonth() + 1), String(tomorrow.getFullYear()))).toBe(false);
  });
  it("allows birth years up to 120 years back", () => {
    const year = new Date().getFullYear();
    expect(validAge("1", "1", String(year - 120))).toBe(true);
    expect(validAge("1", "1", String(year - 121))).toBe(false);
  });
});
