// SPEC rule 20: the feeds start again after ten minutes away.
import { describe, expect, it } from "vitest";
import { AWAY_RELOAD_MS, shouldReloadAfterAway } from "./away";

describe("coming back to the tab", () => {
  it("reloads after longer than ten minutes", () => {
    expect(shouldReloadAfterAway(AWAY_RELOAD_MS + 1000)).toBe(true);
    expect(shouldReloadAfterAway(45 * 60 * 1000)).toBe(true);
  });

  it("keeps the rows at exactly ten minutes, as iOS's comparison does", () => {
    expect(shouldReloadAfterAway(AWAY_RELOAD_MS)).toBe(false);
  });

  it("keeps the rows for a short absence", () => {
    expect(shouldReloadAfterAway(60 * 1000)).toBe(false);
    expect(shouldReloadAfterAway(0)).toBe(false);
  });
});
