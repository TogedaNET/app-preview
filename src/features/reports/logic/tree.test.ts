// iOS has no report tests, so every case here comes from a rule in ios-port/reports/SPEC.md.
import { describe, expect, it } from "vitest";
import { REPORT_KINDS } from "~/lib/validation/report";
import {
  ANONYMITY_NOTE,
  findOption,
  findReason,
  OTHER_OPTION,
  pageOptions,
  reasonsFor,
  type ReasonLeaf,
} from "./tree";

const labels = (kind: Parameters<typeof reasonsFor>[0]) => reasonsFor(kind).map((leaf) => leaf.label);

const leaf = (kind: Parameters<typeof reasonsFor>[0], id: string): ReasonLeaf => {
  const found = findReason(kind, id);
  if (!found) throw new Error(`no ${id} on the ${kind} tree`);
  return found;
};

describe("the reason trees (rules 1-3)", () => {
  it("lists the event tree's five rows in order", () => {
    expect(labels("event")).toEqual(["Inappropriate photos", "Abusive text", "Advertising", "Scam", "Other"]);
  });

  it("is the event tree without Scam for a club", () => {
    expect(labels("club")).toEqual(["Inappropriate photos", "Abusive text", "Advertising", "Other"]);
  });

  it("lists the user tree's five rows in order", () => {
    expect(labels("user")).toEqual([
      "Inappropriate photos",
      "Fake profile",
      "Impersonation",
      "Something that they did in person",
      "Other",
    ]);
  });

  it("gives every leaf the report type iOS sends", () => {
    expect(reasonsFor("event").map((l) => l.reportType)).toEqual([
      "INAPPROPRIATE_PHOTOS",
      "ABUSIVE_TEXT",
      "ADVERTISING",
      "SCAM",
      "OTHER",
    ]);
    expect(reasonsFor("user").map((l) => l.reportType)).toEqual([
      "INAPPROPRIATE_PHOTOS",
      "FAKE_PROFILE",
      "IMPERSONATION",
      "ISSUE_IN_PERSON",
      "OTHER",
    ]);
  });

  it("takes evidence only on the user tree's in-person and Other rows", () => {
    expect(reasonsFor("user").filter((l) => l.allowsEvidence).map((l) => l.id)).toEqual(["in-person", "other"]);
    expect(reasonsFor("event").some((l) => l.allowsEvidence)).toBe(false);
    expect(reasonsFor("club").some((l) => l.allowsEvidence)).toBe(false);
  });

  it("keeps the emergency sentence out of the user note", () => {
    expect(ANONYMITY_NOTE.event).toBe(ANONYMITY_NOTE.club);
    expect(ANONYMITY_NOTE.event).toContain("call the local emergency services");
    expect(ANONYMITY_NOTE.user).toBe("Your report is anonymous.");
  });
});

describe("the choice pages (rules 4, 6, 8)", () => {
  it("shows the four photo reasons in display order, on every kind", () => {
    for (const kind of REPORT_KINDS) {
      expect(pageOptions(leaf(kind, "photos").page).map((o) => o.label)).toEqual([
        "Promotes hate speech or harrassment",
        "Nudity or sexual activity",
        "Intellectual property infingent",
        "Promotes violence or criminal organizations",
      ]);
    }
  });

  it("shows the six scam reasons in order", () => {
    expect(pageOptions(leaf("event", "scam").page).map((o) => o.label)).toEqual([
      "The event did not happened and I was charged",
      "The event did not happened",
      "Misleading title or content",
      "The event promotes alternative payment methods",
      "The Host did not show up",
      "Other",
    ]);
  });

  it("shows the three in-person reasons in order", () => {
    expect(pageOptions(leaf("user", "in-person").page).map((o) => o.label)).toEqual([
      "I was harrased",
      "I was physically hurt",
      "Other",
    ]);
  });

  it("gives a text page no options", () => {
    expect(pageOptions(leaf("event", "other").page)).toEqual([]);
  });

  it("names the Other choice the same on both choice pages that have one", () => {
    expect(findOption(leaf("event", "scam"), OTHER_OPTION)?.label).toBe("Other");
    expect(findOption(leaf("user", "in-person"), OTHER_OPTION)?.label).toBe("Other");
  });
});

describe("looking a reason up", () => {
  it("keeps leaf ids unique within a kind and option ids unique within a leaf", () => {
    for (const kind of REPORT_KINDS) {
      const ids = reasonsFor(kind).map((l) => l.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const l of reasonsFor(kind)) {
        const options = pageOptions(l.page).map((o) => o.id);
        expect(new Set(options).size).toBe(options.length);
      }
    }
  });

  it("finds a known reason and refuses an unknown one", () => {
    expect(findReason("event", "scam")?.label).toBe("Scam");
    expect(findReason("event", "nope")).toBeNull();
  });

  it("refuses a reason that belongs to another kind", () => {
    expect(findReason("club", "scam")).toBeNull();
    expect(findReason("event", "in-person")).toBeNull();
    expect(findReason("user", "abusive-text")).toBeNull();
  });

  it("refuses an option that is not on the leaf", () => {
    expect(findOption(leaf("event", "scam"), "nudity")).toBeNull();
    expect(findOption(leaf("user", "other"), OTHER_OPTION)).toBeNull();
  });
});
