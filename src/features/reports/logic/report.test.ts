// iOS has no report tests, so every case here comes from a rule in ios-port/reports/SPEC.md.
import { describe, expect, it } from "vitest";
import {
  buildReport,
  canSubmit,
  composeDescription,
  emptyAnswers,
  menuRows,
  type ReportAnswers,
  targetField,
  warningFor,
} from "./report";
import type { ReportKind } from "~/lib/validation/report";
import { findReason, type ReasonLeaf } from "./tree";

const leaf = (kind: ReportKind, id: string): ReasonLeaf => {
  const found = findReason(kind, id);
  if (!found) throw new Error(`no ${id} on the ${kind} tree`);
  return found;
};

const answers = (fields: Partial<ReportAnswers> = {}): ReportAnswers => ({ ...emptyAnswers(), ...fields });

const PHOTO = "https://togeda-profile-photos.s3.eu-central-1.amazonaws.com/WEB_a.jpeg";
const PHOTO_2 = "https://togeda-profile-photos.s3.eu-central-1.amazonaws.com/WEB_b.jpeg";

describe("canSubmit (rules 10-12)", () => {
  it("always allows a text page, empty comment included", () => {
    expect(canSubmit(leaf("event", "other"), answers())).toBe(true);
    expect(canSubmit(leaf("user", "fake-profile"), answers({ comment: "   " }))).toBe(true);
  });

  it("needs a choice on the photo and scam pages", () => {
    expect(canSubmit(leaf("event", "photos"), answers())).toBe(false);
    expect(canSubmit(leaf("event", "photos"), answers({ option: "nudity" }))).toBe(true);
    expect(canSubmit(leaf("event", "scam"), answers())).toBe(false);
    expect(canSubmit(leaf("event", "scam"), answers({ option: "misleading" }))).toBe(true);
  });

  it("needs a choice and a comment on the in-person page", () => {
    const inPerson = leaf("user", "in-person");
    expect(canSubmit(inPerson, answers({ comment: "it happened" }))).toBe(false);
    expect(canSubmit(inPerson, answers({ option: "harassed" }))).toBe(false);
    expect(canSubmit(inPerson, answers({ option: "harassed", comment: "   " }))).toBe(false);
    expect(canSubmit(inPerson, answers({ option: "harassed", comment: "it happened" }))).toBe(true);
  });

  it("blocks every page that takes evidence while an upload runs", () => {
    expect(canSubmit(leaf("user", "in-person"), answers({ option: "hurt", comment: "x" }), true)).toBe(false);
    expect(canSubmit(leaf("user", "other"), answers(), true)).toBe(false);
    // The event tree's Other takes no evidence, so an upload cannot be running on it.
    expect(canSubmit(leaf("event", "other"), answers(), true)).toBe(true);
  });
});

describe("warningFor (rule 13)", () => {
  it("uses iOS's singular sentence on the photo and scam pages", () => {
    expect(warningFor(leaf("event", "photos"), answers())).toBe("Please select one of the option.");
    expect(warningFor(leaf("event", "scam"), answers())).toBe("Please select one of the option.");
  });

  it("uses the plural one and the detail one on the in-person page", () => {
    const inPerson = leaf("user", "in-person");
    expect(warningFor(inPerson, answers())).toBe("Please select one of the options.");
    expect(warningFor(inPerson, answers({ option: "hurt" }))).toBe(
      "Please tell us what happened so we can take action.",
    );
    expect(warningFor(inPerson, answers({ option: "hurt", comment: " \n " }))).toBe(
      "Please tell us what happened so we can take action.",
    );
  });

  it("says nothing once the report may be sent", () => {
    expect(warningFor(leaf("event", "photos"), answers({ option: "violence" }))).toBeNull();
    expect(warningFor(leaf("event", "other"), answers())).toBeNull();
    expect(warningFor(leaf("user", "in-person"), answers({ option: "hurt", comment: "x" }))).toBeNull();
  });
});

describe("composeDescription (rules 5, 7, 9, 12, 19)", () => {
  it("sends the photo label alone", () => {
    expect(composeDescription(leaf("event", "photos"), answers({ option: "hate-speech", comment: "ignored" }))).toBe(
      "Promotes hate speech or harrassment",
    );
  });

  it("sends the scam label, or the comment for Other", () => {
    const scam = leaf("event", "scam");
    expect(composeDescription(scam, answers({ option: "host-absent" }))).toBe("The Host did not show up");
    expect(composeDescription(scam, answers({ option: "unheld-charged" }))).toBe(
      "The event did not happened and I was charged",
    );
    expect(composeDescription(scam, answers({ option: "other", comment: "  they took my money  " }))).toBe(
      "they took my money",
    );
    expect(composeDescription(scam, answers({ option: "other" }))).toBe("");
  });

  it("prefixes the in-person comment with its label, except for Other", () => {
    const inPerson = leaf("user", "in-person");
    expect(composeDescription(inPerson, answers({ option: "harassed", comment: " at the bar " }))).toBe(
      "I was harrased: at the bar",
    );
    expect(composeDescription(inPerson, answers({ option: "hurt", comment: "pushed me" }))).toBe(
      "I was physically hurt: pushed me",
    );
    expect(composeDescription(inPerson, answers({ option: "other", comment: "something else" }))).toBe(
      "something else",
    );
  });

  it("sends a text page's comment, and an empty string for an empty one", () => {
    expect(composeDescription(leaf("event", "other"), answers({ comment: " spam " }))).toBe("spam");
    expect(composeDescription(leaf("event", "abusive-text"), answers())).toBe("");
  });

  it("appends the evidence block, one URL a line, only where evidence is allowed", () => {
    expect(
      composeDescription(
        leaf("user", "in-person"),
        answers({ option: "hurt", comment: "pushed me", evidence: [PHOTO, PHOTO_2] }),
      ),
    ).toBe(`I was physically hurt: pushed me\n\nEvidence:\n${PHOTO}\n${PHOTO_2}`);

    expect(composeDescription(leaf("user", "other"), answers({ comment: "look", evidence: [PHOTO] }))).toBe(
      `look\n\nEvidence:\n${PHOTO}`,
    );

    // The event tree's Other looks the same but takes no evidence.
    expect(composeDescription(leaf("event", "other"), answers({ comment: "look", evidence: [PHOTO] }))).toBe("look");
  });

  it("leaves the evidence block out when nothing uploaded", () => {
    expect(composeDescription(leaf("user", "other"), answers({ comment: "look" }))).toBe("look");
  });
});

describe("the body sent to the backend (rule 14)", () => {
  it("fills exactly one target field", () => {
    expect(targetField("event", "EV1")).toEqual({ reportedPost: "EV1" });
    expect(targetField("club", "CL1")).toEqual({ reportedClub: "CL1" });
    expect(targetField("user", "US1")).toEqual({ reportedUser: "US1" });
  });

  it("builds the whole report", () => {
    expect(buildReport("user", "US1", leaf("user", "in-person"), answers({ option: "harassed", comment: "at the bar" }))).toEqual({
      reportType: "ISSUE_IN_PERSON",
      description: "I was harrased: at the bar",
      reportedUser: "US1",
    });
  });
});

describe("menuRows (rules 21, 22, 25)", () => {
  it("offers an owner nothing", () => {
    expect(menuRows("event", { isOwner: true, status: "NOT_PARTICIPATING" })).toEqual({ report: false, hide: false });
    expect(menuRows("club", { isOwner: true })).toEqual({ report: false, hide: false });
  });

  it("offers Hide only to someone who is not going", () => {
    expect(menuRows("event", { isOwner: false, status: "NOT_PARTICIPATING" })).toEqual({ report: true, hide: true });
    expect(menuRows("event", { isOwner: false, status: "IN_QUEUE" })).toEqual({ report: true, hide: true });
    expect(menuRows("event", { isOwner: false, status: "NONE" })).toEqual({ report: true, hide: true });
    expect(menuRows("event", { isOwner: false, status: "PARTICIPATING" })).toEqual({ report: true, hide: false });
  });

  it("never offers Hide on a club or a person", () => {
    expect(menuRows("club", { isOwner: false })).toEqual({ report: true, hide: false });
    expect(menuRows("user", { isOwner: false })).toEqual({ report: true, hide: false });
  });
});
