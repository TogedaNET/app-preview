import { describe, expect, it } from "vitest";
import { isDeletedAccount, needsProfile } from "./account";

const person = { email: "ana@example.com", firstName: "Ana", lastName: "Ivanova" };

describe("isDeletedAccount", () => {
  it("spots the deleted-account placeholder", () => {
    expect(isDeletedAccount({ email: "deletedEmail", firstName: "Deleted", lastName: "user" })).toBe(true);
  });

  it("needs all three values", () => {
    expect(isDeletedAccount(person)).toBe(false);
    expect(isDeletedAccount({ ...person, email: "deletedEmail" })).toBe(false);
    expect(isDeletedAccount({ email: "deletedEmail", firstName: "Deleted", lastName: "User" })).toBe(false);
  });
});

describe("needsProfile", () => {
  it("is owed with no profile or no first name", () => {
    expect(needsProfile(null)).toBe(true);
    expect(needsProfile({ ...person, firstName: "" })).toBe(true);
  });

  it("is done once there's a first name", () => {
    expect(needsProfile(person)).toBe(false);
  });
});
