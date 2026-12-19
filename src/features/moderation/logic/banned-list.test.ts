import { describe, expect, it } from "vitest";
import {
  BANNED_ENTRY,
  type BannedListData,
  bannedAtLabel,
  bannedCountLabel,
  isClubBanManager,
  isEventBanManager,
  removeBanned,
} from "./banned-list";

// SPEC rules 12-13: who the entry row and the list are for.
describe("who may manage bans", () => {
  it("is an event's host and co-hosts, nobody else", () => {
    expect(isEventBanManager("HOST")).toBe(true);
    expect(isEventBanManager("CO_HOST")).toBe(true);
    expect(isEventBanManager("NORMAL")).toBe(false);
    expect(isEventBanManager(undefined)).toBe(false);
    expect(isEventBanManager(null)).toBe(false);
    // A club role is not an event role, whatever it says.
    expect(isEventBanManager("ADMIN")).toBe(false);
  });

  it("is a club's admins, not its members", () => {
    expect(isClubBanManager("ADMIN")).toBe(true);
    expect(isClubBanManager("MEMBER")).toBe(false);
    expect(isClubBanManager(undefined)).toBe(false);
    expect(isClubBanManager("HOST")).toBe(false);
  });
});

// SPEC rule 1.
describe("bannedCountLabel", () => {
  it("writes one banned person in the singular", () => {
    expect(bannedCountLabel(1)).toBe("1 banned");
  });

  it("writes every other count in the plural, nought included", () => {
    expect(bannedCountLabel(0)).toBe("0 banned");
    expect(bannedCountLabel(2)).toBe("2 banned");
    expect(bannedCountLabel(37)).toBe("37 banned");
  });
});

// SPEC rule 2.
describe("bannedAtLabel", () => {
  const now = new Date(2026, 11, 19);

  it("writes a ban from this year as the day and month, as iOS does", () => {
    expect(bannedAtLabel(new Date(2026, 11, 5), now)).toBe("Banned 5 Dec");
    expect(bannedAtLabel(new Date(2026, 0, 1), now)).toBe("Banned 1 Jan");
  });

  it("adds the year to an older ban, which iOS leaves out", () => {
    expect(bannedAtLabel(new Date(2024, 11, 5), now)).toBe("Banned 5 Dec 2024");
  });

  it("writes today's ban as today's date, never as 'Today'", () => {
    expect(bannedAtLabel(new Date(2026, 11, 19), now)).toBe("Banned 19 Dec");
  });
});

// SPEC rule 11. The caption function itself is 3.3's (`entryRowCaption`, tested there); what
// moderation owns is the wording it is given. It cannot be imported here: `features/events` reads
// this file for its entry row, and the architecture test forbids a cycle between two slices.
describe("the entry row's wording", () => {
  it("names the one person who was removed", () => {
    expect(BANNED_ENTRY.single("Mira Ivanov")).toBe("Mira Ivanov was removed");
  });

  it("names the first of several and says & others", () => {
    expect(BANNED_ENTRY.others("Mira Ivanov")).toBe("Mira Ivanov & others");
  });

  it("titles the row as iOS does", () => {
    expect(BANNED_ENTRY.title).toBe("View Banned List.");
  });
});

// SPEC rule 4.
describe("removeBanned", () => {
  type Row = { id: string };
  const list = (...pages: { items: Row[]; lastPage: boolean; total?: number }[]): BannedListData<Row> => ({
    pages,
    pageParams: pages.map((_, index) => index),
  });

  it("takes the row out and drops the count by one", () => {
    const after = removeBanned(list({ items: [{ id: "a" }, { id: "b" }], lastPage: true, total: 2 }), "a");
    expect(after?.pages[0]?.items).toEqual([{ id: "b" }]);
    expect(after?.pages[0]?.total).toBe(1);
  });

  it("corrects the count on every page, not only the one the row sat on", () => {
    const after = removeBanned(
      list({ items: [{ id: "a" }], lastPage: false, total: 3 }, { items: [{ id: "b" }], lastPage: true, total: 3 }),
      "b",
    );
    expect(after?.pages.map((page) => page.total)).toEqual([2, 2]);
    expect(after?.pages[1]?.items).toEqual([]);
  });

  it("never drops the count below nought", () => {
    const after = removeBanned(list({ items: [{ id: "a" }], lastPage: true, total: 0 }), "a");
    expect(after?.pages[0]?.total).toBe(0);
  });

  it("leaves a page that carries no count alone", () => {
    const after = removeBanned(list({ items: [{ id: "a" }], lastPage: true }), "a");
    expect(after?.pages[0]).toEqual({ items: [], lastPage: true });
  });

  it("changes nothing for someone who isn't in the list", () => {
    const before = list({ items: [{ id: "a" }], lastPage: true, total: 1 });
    expect(removeBanned(before, "z")).toBe(before);
  });

  it("leaves an unloaded list undefined", () => {
    expect(removeBanned(undefined, "a")).toBeUndefined();
  });
});
