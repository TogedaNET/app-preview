import { describe, expect, it } from "vitest";
import { isValidEmail } from "./validation";

describe("isValidEmail", () => {
  it("wants something@domain.tld with no spaces", () => {
    expect(isValidEmail("ana@togeda.net")).toBe(true);
    expect(isValidEmail("ana@togeda")).toBe(false);
    expect(isValidEmail("ana maria@togeda.net")).toBe(false);
    expect(isValidEmail("")).toBe(false);
  });
});

// The password rules moved to `src/lib/validation/password.test.ts` with ticket 1.1, and the name
// and birth-date rules to `src/lib/validation/profile.test.ts` with 1.5, where both are shared with
// the routes that re-check them.
