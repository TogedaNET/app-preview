// SPEC rules 19-22 as cache edits: what iOS does to its three arrays, done to the loaded pages.
import { describe, expect, it } from "vitest";
import type { ParticipantRow } from "~/lib/app-api/types/events";
import {
  idsInList,
  type ListData,
  patchInList,
  prependToList,
  removeFromList,
  replaceInList,
} from "./participant-list";

const row = (id: string, over: Partial<ParticipantRow> = {}): ParticipantRow => ({
  id,
  firstName: id,
  lastName: "P",
  userRole: "NORMAL",
  type: "NORMAL",
  locationStatus: "NONE",
  guests: 0,
  ...over,
});

/** Two loaded pages, the second not the last. */
const data = (): ListData<ParticipantRow> => ({
  pages: [
    { items: [row("a"), row("b")], lastPage: false },
    { items: [row("c")], lastPage: false },
  ],
  pageParams: [0, 1],
});

const ids = (list: ListData<ParticipantRow> | undefined) => list?.pages.map((page) => page.items.map((i) => i.id));

describe("removeFromList", () => {
  it("drops the person from whichever page holds them", () => {
    expect(ids(removeFromList(data(), "b"))).toEqual([["a"], ["c"]]);
    expect(ids(removeFromList(data(), "c"))).toEqual([["a", "b"], []]);
  });

  it("leaves an id it does not hold alone", () => {
    expect(ids(removeFromList(data(), "zz"))).toEqual([["a", "b"], ["c"]]);
  });

  it("does nothing to a list that has not loaded", () => {
    expect(removeFromList(undefined, "a")).toBeUndefined();
  });

  it("keeps the page boundaries and params", () => {
    const next = removeFromList(data(), "a");
    expect(next?.pages).toHaveLength(2);
    expect(next?.pageParams).toEqual([0, 1]);
    expect(next?.pages[1]?.lastPage).toBe(false);
  });
});

describe("replaceInList", () => {
  it("puts the server's row in place of the old one", () => {
    const next = replaceInList(data(), row("b", { locationStatus: "ARRIVED", guests: 2 }));
    expect(next?.pages[0]?.items[1]).toEqual(row("b", { locationStatus: "ARRIVED", guests: 2 }));
  });

  it("adds nothing for a row the list does not hold", () => {
    expect(ids(replaceInList(data(), row("zz")))).toEqual([["a", "b"], ["c"]]);
  });
});

describe("patchInList", () => {
  it("rewrites one row from itself", () => {
    const next = patchInList(data(), "c", (person) => ({ ...person, type: "CO_HOST" as const }));
    expect(next?.pages[1]?.items[0]?.type).toBe("CO_HOST");
    expect(next?.pages[0]?.items[0]?.type).toBe("NORMAL");
  });
});

describe("prependToList", () => {
  it("puts new people at the top of the first page", () => {
    expect(ids(prependToList(data(), [row("x"), row("y")]))).toEqual([["x", "y", "a", "b"], ["c"]]);
  });

  it("never adds somebody the list already holds, on any page", () => {
    expect(ids(prependToList(data(), [row("c"), row("x")]))).toEqual([["x", "a", "b"], ["c"]]);
    expect(ids(prependToList(data(), [row("a")]))).toEqual([["a", "b"], ["c"]]);
  });

  it("does nothing with nobody to add, or to a list that has not loaded", () => {
    expect(ids(prependToList(data(), []))).toEqual([["a", "b"], ["c"]]);
    expect(prependToList(undefined, [row("x")])).toBeUndefined();
  });

  it("does nothing to a list with no pages at all", () => {
    const empty: ListData<ParticipantRow> = { pages: [], pageParams: [] };
    expect(prependToList(empty, [row("x")])).toEqual(empty);
  });
});

describe("idsInList", () => {
  it("collects every id across the pages", () => {
    expect([...idsInList(data())].sort()).toEqual(["a", "b", "c"]);
    expect(idsInList<ParticipantRow>(undefined).size).toBe(0);
  });
});
