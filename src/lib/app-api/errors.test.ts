import { describe, expect, it } from "vitest";
import { AppApiError, banMessage, failureMessage, isAccountBlocked, unwrap } from "./errors";

describe("unwrap", () => {
  it("returns the data of a success", () => {
    expect(unwrap({ ok: true, status: 200, data: { success: true } })).toEqual({ success: true });
  });
  it("throws a refusal as an AppApiError with its status and body", () => {
    const thrown = (() => {
      try {
        unwrap({ ok: false, status: 404, data: { error: "Not found" } });
      } catch (err) {
        return err;
      }
    })();
    expect(thrown).toBeInstanceOf(AppApiError);
    expect(thrown).toMatchObject({ ok: false, status: 404, data: { error: "Not found" } });
  });
  it("is read like a failed answer", () => {
    expect(banMessage(new AppApiError(403, { code: "BANNED_FROM_EVENT", error: "Removed by host" }))).toBe("Removed by host");
    expect(isAccountBlocked(new AppApiError(403, { code: "ACCOUNT_BANNED", caseId: "case-1" }))).toBe(true);
    expect(failureMessage(new AppApiError(400, { error: "Only 2 left" }), "fallback")).toBe("Only 2 left");
  });
});

const fail = (status: number, code?: string, error?: string) => ({ ok: false as const, status, data: { code, error } });
const blocked = (status: number, code?: string, caseId?: string) => ({ ok: false as const, status, data: { code, caseId } });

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
  it("spots a blocked account or device by its case, as iOS does", () => {
    expect(isAccountBlocked(blocked(403, "ACCOUNT_BANNED", "case-1"))).toBe(true);
    expect(isAccountBlocked(blocked(403, "DEVICE_BLOCKED", "case-1"))).toBe(true);
    // The spec: an unrecognised code is still a block.
    expect(isAccountBlocked(blocked(403, "SOME_FUTURE_BLOCK", "case-1"))).toBe(true);
  });
  it("leaves bans and ordinary refusals alone", () => {
    expect(isAccountBlocked(blocked(403, "BANNED_FROM_CLUB", "case-1"))).toBe(false);
    expect(isAccountBlocked(blocked(403, "ACCOUNT_BANNED"))).toBe(false);
    expect(isAccountBlocked(blocked(403, undefined, "case-1"))).toBe(false);
    expect(isAccountBlocked(fail(403))).toBe(false);
    expect(isAccountBlocked(fail(403, "TIER_SUBSCRIPTION_REQUIRED"))).toBe(false);
    expect(isAccountBlocked(blocked(401, "ACCOUNT_BANNED", "case-1"))).toBe(false);
  });
  // iOS guards the same way (AuthService.swift:112: an empty caseId is not a block), because
  // without a case number the blocked page has nothing to show and nothing to appeal against.
  it("needs a case number worth keeping, not just the field", () => {
    expect(isAccountBlocked(blocked(403, "ACCOUNT_BANNED", ""))).toBe(false);
    expect(isAccountBlocked(blocked(403, "", "case-1"))).toBe(false);
  });
});

const failWith = (status: number, data: { error?: string; code?: string }) => ({ ok: false as const, status, data });

describe("failureMessage", () => {
  it("shows a ban's message, or the fallback ban text", () => {
    expect(failureMessage(failWith(403, { code: "BANNED_FROM_EVENT", error: "Removed by host" }), "x")).toBe("Removed by host");
    expect(failureMessage(failWith(403, { code: "BANNED_FROM_CLUB" }), "x")).toBe("You were removed and can't join again.");
  });
  it("shows the server's 400 and falls back otherwise", () => {
    expect(failureMessage(failWith(400, { error: "Only 2 left" }), "fallback")).toBe("Only 2 left");
    expect(failureMessage(failWith(403, { error: "Forbidden" }), "fallback")).toBe("fallback");
    expect(failureMessage(failWith(500, { error: "Boom" }), "fallback")).toBe("fallback");
  });
});
