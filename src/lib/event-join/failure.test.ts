import { describe, expect, it } from "vitest";
import { failureMessage } from "./failure";

const fail = (status: number, data: { error?: string; code?: string }) => ({ ok: false as const, status, data });

describe("failureMessage", () => {
  it("shows a ban's message, or the fallback ban text", () => {
    expect(failureMessage(fail(403, { code: "BANNED_FROM_EVENT", error: "Removed by host" }), "x")).toBe("Removed by host");
    expect(failureMessage(fail(403, { code: "BANNED_FROM_CLUB" }), "x")).toBe("You were removed and can't join again.");
  });
  it("shows the server's 400 and falls back otherwise", () => {
    expect(failureMessage(fail(400, { error: "Only 2 left" }), "fallback")).toBe("Only 2 left");
    expect(failureMessage(fail(403, { error: "Forbidden" }), "fallback")).toBe("fallback");
    expect(failureMessage(fail(500, { error: "Boom" }), "fallback")).toBe("fallback");
  });
});
