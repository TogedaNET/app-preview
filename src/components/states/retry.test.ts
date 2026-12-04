import { describe, expect, it } from "vitest";
import { FIRST_RETRY_MS, nextRetryDelay, RETRY_MS } from "./retry";

describe("nextRetryDelay (iOS InternalServerErrorView)", () => {
  const now = 1_000_000;
  const page = "/event/E";

  it("waits 5 s for a new outage", () => {
    expect(nextRetryDelay(now, page, null)).toBe(FIRST_RETRY_MS);
    expect(nextRetryDelay(now, page, { at: now - 120_000, manual: false, page })).toBe(FIRST_RETRY_MS);
  });

  it("waits 10 s after an automatic try failed", () => {
    expect(nextRetryDelay(now, page, { at: now - 2_000, manual: false, page })).toBe(RETRY_MS);
  });

  it("starts over at 5 s after Try Again Now", () => {
    expect(nextRetryDelay(now, page, { at: now - 2_000, manual: true, page })).toBe(FIRST_RETRY_MS);
  });

  it("treats an error on another page as a new outage", () => {
    expect(nextRetryDelay(now, "/club/C", { at: now - 2_000, manual: false, page })).toBe(FIRST_RETRY_MS);
  });
});
