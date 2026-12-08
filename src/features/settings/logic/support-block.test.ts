import { describe, expect, it } from "vitest";
import { MAX_FEEDBACK_LENGTH } from "~/lib/app-api/schemas/users";
import { ageFromBirthDate, composeSupportBlock, type SupportBlockAccount } from "./support-block";

const account: SupportBlockAccount = {
  firstName: "Martin",
  lastName: "Stilianov",
  email: "someone@example.com",
  id: "user-123",
  gender: "MALE",
  birthDate: "1995-06-15",
  city: "Sofia",
  country: "Bulgaria",
};

const options = { appVersion: "0.1.0", userAgent: "Mozilla/5.0 (Macintosh)", now: new Date("2026-12-08T10:00:00Z") };

describe("ageFromBirthDate (iOS calculateAge)", () => {
  const now = new Date("2026-12-08T10:00:00Z");

  it("counts whole years", () => {
    expect(ageFromBirthDate("1995-06-15", now)).toBe(31);
  });

  it("has not counted a birthday still to come this year", () => {
    expect(ageFromBirthDate("1995-12-09", now)).toBe(30);
  });

  it("counts the birthday itself", () => {
    expect(ageFromBirthDate("1995-12-08", now)).toBe(31);
  });

  it("gives nothing for a date-time, exactly as iOS's three-integer split does", () => {
    expect(ageFromBirthDate("1995-06-15T12:00:00Z", now)).toBeNull();
  });

  it("gives nothing for nonsense", () => {
    expect(ageFromBirthDate("", now)).toBeNull();
    expect(ageFromBirthDate("1995-06", now)).toBeNull();
    expect(ageFromBirthDate("not-a-date", now)).toBeNull();
  });
});

describe("composeSupportBlock", () => {
  it("puts the note first, then iOS's fenced detail block", () => {
    const block = composeSupportBlock("Too many notifications", account, options);
    expect(block).toBe(
      [
        "Too many notifications",
        "",
        "---------------------------------",
        "Name: Martin Stilianov",
        "Email: someone@example.com",
        "User ID: user-123",
        "Gender: MALE",
        "Years: 31",
        "City: Sofia",
        "Country: Bulgaria",
        "App: Togeda Web 0.1.0",
        "Device: Mozilla/5.0 (Macintosh)",
        "---------------------------------",
      ].join("\n"),
    );
  });

  it("prints N/A for a missing city, country, age and user agent, as iOS does", () => {
    const block = composeSupportBlock(
      "",
      { ...account, city: undefined, country: undefined, birthDate: "" },
      { ...options, userAgent: "" },
    );
    expect(block).toContain("City: N/A");
    expect(block).toContain("Country: N/A");
    expect(block).toContain("Years: N/A");
    expect(block).toContain("Device: N/A");
  });

  it("stays inside the spec's 2,000 characters however long the note is", () => {
    const block = composeSupportBlock("x".repeat(5_000), account, options);
    expect(block.length).toBeLessThanOrEqual(MAX_FEEDBACK_LENGTH);
    // The details survive: they are what support acts on.
    expect(block).toContain("User ID: user-123");
    expect(block.endsWith("---------------------------------")).toBe(true);
  });

  it("keeps a note at the form's own cap whole", () => {
    const note = "y".repeat(1_500);
    const block = composeSupportBlock(note, account, options);
    expect(block.startsWith(note)).toBe(true);
    expect(block.length).toBeLessThanOrEqual(MAX_FEEDBACK_LENGTH);
  });
});
