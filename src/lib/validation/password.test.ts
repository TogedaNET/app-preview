import { describe, expect, it } from "vitest";
import {
  hasWhitespace,
  isAcceptablePassword,
  isValidPassword,
  MAX_PASSWORD_LENGTH,
  passwordChecks,
  passwordsMatch,
  PASSWORD_RULES_MESSAGE,
  SPECIAL_CHARACTERS,
} from "./password";

// Cases from SPEC §16 (ios-port/auth-pages/SPEC.md). iOS has no unit test for these rules, so the
// inputs come from the rules themselves: RegistrationView.swift:292-313 and :317-408.

describe("password rules (iOS RegistrationView.swift:292-313)", () => {
  it("accepts a password that meets every rule", () => {
    expect(isValidPassword("Passw0rd!")).toBe(true);
    expect(isAcceptablePassword("Passw0rd!")).toBe(true);
  });

  it("needs at least 8 characters", () => {
    expect(passwordChecks("Pas0rd!").length).toBe(false);
    expect(isValidPassword("Pas0rd!")).toBe(false);
    expect(passwordChecks("Passw0rd!").length).toBe(true);
  });

  it("needs an upper and a lower case letter, as one condition", () => {
    expect(passwordChecks("passw0rd!").letterCase).toBe(false);
    expect(passwordChecks("PASSW0RD!").letterCase).toBe(false);
    expect(passwordChecks("Passw0rd!").letterCase).toBe(true);
    expect(isValidPassword("passw0rd!")).toBe(false);
    expect(isValidPassword("PASSW0RD!")).toBe(false);
  });

  it("needs a digit", () => {
    expect(passwordChecks("Password!").number).toBe(false);
    expect(isValidPassword("Password!")).toBe(false);
  });

  it("needs a special character", () => {
    expect(passwordChecks("Passw0rd").special).toBe(false);
    expect(isValidPassword("Passw0rd")).toBe(false);
  });

  it("reports the four conditions independently, so partial progress shows", () => {
    expect(passwordChecks("abc")).toEqual({
      length: false,
      letterCase: false,
      number: false,
      special: false,
    });
    expect(passwordChecks("Abcdefgh")).toEqual({
      length: true,
      letterCase: true,
      number: false,
      special: false,
    });
    expect(passwordChecks("Abcdefg1")).toEqual({
      length: true,
      letterCase: true,
      number: true,
      special: false,
    });
  });
});

describe("the special-character set (RegistrationView.swift:297)", () => {
  // Every character of iOS's class, one case each. The list is written out rather than taken from
  // SPECIAL_CHARACTERS, so a change to that constant fails here instead of passing silently.
  const iosSpecials = [
    "^", "$", "*", ".", "{", "}", "(", ")", "?", "[", "]", "-",
    "!", "@", "#", "%", "&", "/", ",", ">", "<", "'", ":", ";",
    "|", "_", "~", "`", "+", "=",
  ];

  it("is exactly iOS's 30 characters", () => {
    expect([...SPECIAL_CHARACTERS].sort()).toEqual([...iosSpecials].sort());
    expect(SPECIAL_CHARACTERS).toHaveLength(30);
  });

  it.each(iosSpecials)("accepts %s as the special character", (c) => {
    expect(passwordChecks(`Passw0rd${c}`).special).toBe(true);
    expect(isValidPassword(`Passw0rd${c}`)).toBe(true);
  });

  // The three the web's old `logic/validation.ts:13` got wrong. Regression tests for SPEC rule 16.
  it('rejects " , which iOS does not list and the old web check accepted', () => {
    expect(passwordChecks('Passw0rd"').special).toBe(false);
    expect(isValidPassword('Passw0rd"')).toBe(false);
  });

  it("rejects a backslash, which iOS does not list and the old web check accepted", () => {
    expect(passwordChecks("Passw0rd\\").special).toBe(false);
    expect(isValidPassword("Passw0rd\\")).toBe(false);
  });

  it("accepts a backtick, which iOS lists and the old web check rejected", () => {
    expect(passwordChecks("Passw0rd`").special).toBe(true);
    expect(isValidPassword("Passw0rd`")).toBe(true);
  });

  it("does not treat an ordinary letter or digit as special", () => {
    expect(passwordChecks("Passw0rdx").special).toBe(false);
    expect(passwordChecks("Passw0rd9").special).toBe(false);
  });
});

describe("whitespace (RegistrationView.swift:284-290)", () => {
  it("finds a space anywhere", () => {
    expect(hasWhitespace("Passw0rd !")).toBe(true);
    expect(hasWhitespace(" Passw0rd!")).toBe(true);
    expect(hasWhitespace("Passw0rd!")).toBe(false);
  });

  it("finds a tab and a non-breaking space", () => {
    expect(hasWhitespace("Passw0rd\t!")).toBe(true);
    expect(hasWhitespace("Passw0rd !")).toBe(true);
  });

  it("is reported separately from the other rules, as iOS does", () => {
    // A password with a space still satisfies validatePassword on iOS; only the submit guard adds it.
    expect(isValidPassword("Passw0rd !")).toBe(true);
    expect(isAcceptablePassword("Passw0rd !")).toBe(false);
  });
});

describe("bounds and confirmation", () => {
  it("refuses a password longer than the maximum", () => {
    const long = `Aa1!${"x".repeat(MAX_PASSWORD_LENGTH)}`;
    expect(isValidPassword(long)).toBe(true);
    expect(isAcceptablePassword(long)).toBe(false);
    expect(isAcceptablePassword(`Aa1!${"x".repeat(MAX_PASSWORD_LENGTH - 4)}`)).toBe(true);
  });

  it("matches only an equal, non-empty pair (samePassword)", () => {
    expect(passwordsMatch("Passw0rd!", "Passw0rd!")).toBe(true);
    expect(passwordsMatch("Passw0rd!", "Passw0rd")).toBe(false);
    expect(passwordsMatch("", "")).toBe(false);
  });
});

describe("the rules message (RegistrationView.swift:306-308)", () => {
  it("is iOS's sentence, with iOS's printed character class", () => {
    expect(PASSWORD_RULES_MESSAGE).toBe(
      "Password must be at least 8 characters long, contain at least one uppercase letter, " +
        "one lowercase letter, one number, and one special character " +
        "[^$*.{}()?-!@#%&/,><':;|_~`+=].",
    );
  });
});
