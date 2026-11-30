import { describe, expect, it } from "vitest";
import { banMessage, isAccountBlocked } from "./errors";

const fail = (status: number, code?: string, error?: string) => ({ ok: false as const, status, data: { code, error } });

describe("banMessage", () => {
  it("is the message of a ban 403, with iOS's fallback", () => {
    expect(banMessage(fail(403, "BANNED_FROM_CLUB", "You were removed from this club."))).toBe("You were removed from this club.");
    expect(banMessage(fail(403, "BANNED_FROM_EVENT"))).toBe("You were removed and can't join again.");
  });
  it("is null for any other failure", () => {
    expect(banMessage(fail(403, "ACCOUNT_BANNED"))).toBeNull();
    expect(banMessage(fail(403))).toBeNull();
    expect(banMessage(fail(400, "BANNED_FROM_CLUB"))).toBeNull();
  });
  it("spots a blocked account or device", () => {
    expect(isAccountBlocked(fail(403, "ACCOUNT_BANNED"))).toBe(true);
    expect(isAccountBlocked(fail(403, "DEVICE_BLOCKED"))).toBe(true);
    expect(isAccountBlocked(fail(403, "BANNED_FROM_CLUB"))).toBe(false);
    expect(isAccountBlocked(fail(403))).toBe(false);
    expect(isAccountBlocked(fail(403, "TIER_SUBSCRIPTION_REQUIRED"))).toBe(false);
    expect(isAccountBlocked(fail(401, "ACCOUNT_BANNED"))).toBe(false);
  });
});
