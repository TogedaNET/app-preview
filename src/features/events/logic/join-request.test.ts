// SPEC rule 28 (the expiry label) and the two entry-row captions.
import { describe, expect, it } from "vitest";
import type { PersonRowData } from "~/lib/app-api/types/events";
import { daysLeftLabel, entryRowCaption, REQUESTS_ENTRY, WAITLIST_ENTRY } from "./join-request";

const DAY = 86_400_000;
const now = Date.parse("2026-12-18T12:00:00Z");
const inDays = (days: number) => (now + days * DAY) / 1000;

describe("daysLeftLabel", () => {
  it("counts the whole days left", () => {
    expect(daysLeftLabel(inDays(3), now)).toBe("3 days left");
    expect(daysLeftLabel(inDays(1), now)).toBe("1 days left");
  });

  it("truncates a part day, as iOS's dateComponents does", () => {
    expect(daysLeftLabel(inDays(2.9), now)).toBe("2 days left");
    expect(daysLeftLabel(inDays(0.9), now)).toBe("0 days left");
  });

  it("never goes negative", () => {
    expect(daysLeftLabel(inDays(-5), now)).toBe("0 days left");
    expect(daysLeftLabel(inDays(0), now)).toBe("0 days left");
  });
});

describe("entryRowCaption", () => {
  const person = (firstName: string): PersonRowData => ({
    id: firstName,
    firstName,
    lastName: "Lovelace",
    userRole: "NORMAL",
  });

  it("names the one person waiting", () => {
    expect(entryRowCaption([person("Ada")], REQUESTS_ENTRY)).toBe("Ada Lovelace is waiting approval");
    expect(entryRowCaption([person("Ada")], WAITLIST_ENTRY)).toBe("Ada Lovelace is waiting ...");
  });

  it("names the first of several", () => {
    expect(entryRowCaption([person("Ada"), person("Bo")], REQUESTS_ENTRY)).toBe("Ada Lovelace & others");
    expect(entryRowCaption([person("Ada"), person("Bo")], WAITLIST_ENTRY)).toBe("Ada Lovelace & others");
  });

  it("says nothing when nobody is waiting", () => {
    expect(entryRowCaption([], REQUESTS_ENTRY)).toBeNull();
  });
});
