// Every state's words, in both modes. The copy is iOS's, so a change here is a change to the port.
import { describe, expect, it } from "vitest";
import { pickErrorMessage, PLACE_ERROR_CODES, searchMessage, type SearchPhase } from "./search-status";

const cities = { mode: "cities" as const, query: "sofiaa" };
const places = { mode: "places" as const, query: "sofiaa" };

describe("searchMessage", () => {
  it("says nothing while the field is empty or showing rows", () => {
    expect(searchMessage("idle", cities)).toBeNull();
    expect(searchMessage("results", cities)).toBeNull();
  });

  it("says Searching… in both modes", () => {
    expect(searchMessage("searching", cities)).toEqual({ title: "Searching…" });
    expect(searchMessage("searching", places)?.title).toBe("Searching…");
  });

  it("echoes the query in curly quotes, naming cities or places", () => {
    expect(searchMessage("noMatch", cities)).toEqual({
      title: "No cities match “sofiaa”",
      detail: "Check the spelling or try a nearby town.",
    });
    expect(searchMessage("noMatch", places)?.title).toBe("No places match “sofiaa”");
  });

  it("tells a failure apart from no match", () => {
    expect(searchMessage("failed", cities)).toEqual({
      title: "Couldn't search right now",
      detail: "Check your connection and try again.",
    });
  });

  it("has a message, or deliberately none, for every phase", () => {
    const phases: SearchPhase[] = ["idle", "searching", "results", "noMatch", "failed"];
    for (const phase of phases) expect(() => searchMessage(phase, cities)).not.toThrow();
  });
});

describe("pickErrorMessage", () => {
  it("asks for a city when the pick wasn't one", () => {
    expect(pickErrorMessage(PLACE_ERROR_CODES.notACity)).toBe("Choose a city or town.");
  });

  it("gives the same failure for a missing place, an unknown code and no code", () => {
    const failure = "Couldn't open that place. Please try again.";
    expect(pickErrorMessage(PLACE_ERROR_CODES.notFound)).toBe(failure);
    expect(pickErrorMessage(PLACE_ERROR_CODES.unavailable)).toBe(failure);
    expect(pickErrorMessage(undefined)).toBe(failure);
  });
});
