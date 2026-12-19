// iOS has no unit tests for the search screen (`grep` over UnitTests/ for RecentSearch,
// trimAndLimitWhitespace and searchedQuery finds nothing), so these cases come from the spec:
// ios-port/search/SPEC.md rules 6, 8, 15 and 17.
import { describe, expect, it } from "vitest";
import {
  isAwaiting,
  noResultsMessage,
  noResultsTitle,
  openFailedMessage,
  RECENT_KIND,
  recentsEmptyMessage,
  SEARCH_DEBOUNCE_MS,
  SEARCH_SEGMENTS,
  unavailableMessage,
} from "./segments";

describe("the segments", () => {
  it("are iOS's three, in its order, with People where iOS says Users", () => {
    expect(SEARCH_SEGMENTS.map((s) => s.id)).toEqual(["events", "people", "clubs"]);
    expect(SEARCH_SEGMENTS.map((s) => s.label)).toEqual(["Events", "People", "Clubs"]);
  });

  it("waits a full second, as iOS does — not the 300 ms the other search fields use", () => {
    expect(SEARCH_DEBOUNCE_MS).toBe(1000);
  });

  it("maps each segment to the noun iOS's messages use", () => {
    expect(RECENT_KIND).toEqual({ events: "event", people: "user", clubs: "club" });
  });
});

describe("isAwaiting (rule 6)", () => {
  it("is true before the first answer for what was typed", () => {
    expect(isAwaiting("ada", null)).toBe(true);
  });

  it("is true while the typing has moved on from what was searched", () => {
    expect(isAwaiting("adam", "ada")).toBe(true);
  });

  it("is false once the answer is for what is in the box", () => {
    expect(isAwaiting("ada", "ada")).toBe(false);
  });

  it("is false for an empty box, which shows the recents instead", () => {
    expect(isAwaiting("", null)).toBe(false);
    expect(isAwaiting("", "ada")).toBe(false);
  });
});

describe("the copy", () => {
  it("titles each segment's empty result (rule 8)", () => {
    expect(noResultsTitle("events")).toBe("No events found");
    expect(noResultsTitle("people")).toBe("No people found");
    expect(noResultsTitle("clubs")).toBe("No clubs found");
  });

  it("names the query in curly quotes, as iOS writes it (rule 8)", () => {
    expect(noResultsMessage("events", "ada")).toBe("There are no events named \u201Cada\u201D.");
    expect(noResultsMessage("people", "ada")).toBe("There are no people named \u201Cada\u201D.");
    expect(noResultsMessage("clubs", "ada")).toBe("There are no clubs named \u201Cada\u201D.");
  });

  it("explains an empty recents list per segment (rule 17)", () => {
    expect(recentsEmptyMessage("events")).toBe("Events you open from search will show up here.");
    expect(recentsEmptyMessage("people")).toBe("People you open from search will show up here.");
    expect(recentsEmptyMessage("clubs")).toBe("Clubs you open from search will show up here.");
  });

  it("uses iOS's nouns for a recent that is gone, not the segment labels (rule 15)", () => {
    expect(unavailableMessage("events")).toBe("This event is no longer available.");
    expect(unavailableMessage("people")).toBe("This user is no longer available.");
    expect(unavailableMessage("clubs")).toBe("This club is no longer available.");
  });

  it("says to try again when opening a recent failed for another reason (rule 15)", () => {
    expect(openFailedMessage("events")).toBe("Couldn't open this event. Please try again.");
    expect(openFailedMessage("people")).toBe("Couldn't open this user. Please try again.");
    expect(openFailedMessage("clubs")).toBe("Couldn't open this club. Please try again.");
  });
});
