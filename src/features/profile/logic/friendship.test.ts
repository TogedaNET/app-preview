import { describe, expect, it } from "vitest";
import {
  coveredCopy,
  lockedEventsMessage,
  mutualsLabel,
  noShowTone,
  primaryButton,
  respondEmoji,
  secondButton,
} from "./friendship";

describe("primaryButton", () => {
  it("offers the right label and action for each status", () => {
    expect(primaryButton("FRIENDS")).toEqual({ label: "Friends", action: "remove" });
    expect(primaryButton("NOT_FRIENDS")).toEqual({ label: "Add Friend", action: "send" });
    expect(primaryButton("RECEIVED_FRIEND_REQUEST")).toEqual({ label: "Respond", action: "respond" });
    expect(primaryButton("SENT_FRIEND_REQUEST")).toEqual({ label: "Cancel", action: "cancel" });
  });

  // iOS shows "Loading..." until the profile lands, rather than a button that might be wrong.
  it("says Loading... before the status is known", () => {
    expect(primaryButton(null)).toEqual({ label: "Loading...", action: "none" });
  });

  // Both blocked statuses fall through iOS's chain. The row is never drawn then, but the fallback
  // must still offer nothing to press.
  it("offers nothing for a blocked status", () => {
    expect(primaryButton("BLOCKED_BY_YOU").action).toBe("none");
    expect(primaryButton("BLOCKED_YOU").action).toBe("none");
  });
});

describe("secondButton", () => {
  it("is Message only between friends", () => {
    expect(secondButton("FRIENDS")).toBe("message");
    expect(secondButton("NOT_FRIENDS")).toBe("share");
    expect(secondButton("SENT_FRIEND_REQUEST")).toBe("share");
    expect(secondButton(null)).toBe("share");
  });
});

describe("respondEmoji", () => {
  it("picks the pair from both genders", () => {
    expect(respondEmoji("MALE", "MALE")).toEqual({ accept: "🤝", deny: "🫡" });
    expect(respondEmoji("MALE", "FEMALE")).toEqual({ accept: "😉", deny: "🫠" });
    expect(respondEmoji("FEMALE", "FEMALE")).toEqual({ accept: "✨", deny: "🫣" });
    expect(respondEmoji("FEMALE", "MALE")).toEqual({ accept: "😎", deny: "🏋️" });
  });

  it("falls back when either gender is missing", () => {
    expect(respondEmoji(null, "MALE")).toEqual({ accept: "😁", deny: "😟" });
    expect(respondEmoji("FEMALE", null)).toEqual({ accept: "😁", deny: "😟" });
    expect(respondEmoji(null, null)).toEqual({ accept: "😁", deny: "😟" });
  });
});

describe("noShowTone", () => {
  // The exact boundaries iOS uses: < 5, 5..9, >= 10.
  it("changes at 5 and at 10", () => {
    expect(noShowTone(0)).toBe("muted");
    expect(noShowTone(4)).toBe("muted");
    expect(noShowTone(5)).toBe("warn");
    expect(noShowTone(9)).toBe("warn");
    expect(noShowTone(10)).toBe("danger");
    expect(noShowTone(99)).toBe("danger");
  });
});

describe("mutualsLabel", () => {
  it("is singular at one and plural above", () => {
    expect(mutualsLabel(1)).toBe("1 Mutual");
    expect(mutualsLabel(2)).toBe("2 Mutuals");
    expect(mutualsLabel(40)).toBe("40 Mutuals");
  });

  it("is nothing at zero, so the line is left out", () => {
    expect(mutualsLabel(0)).toBeNull();
  });
});

describe("lockedEventsMessage", () => {
  it("names the person whose events they are", () => {
    expect(lockedEventsMessage("Ada")).toBe("Only friends can see Ada's events");
  });
});

describe("coveredCopy", () => {
  it("tells you when you did the blocking, and where to undo it", () => {
    expect(coveredCopy("blockedByYou")).toEqual({
      title: "Blocked User",
      message: "You have blocked this user. Go to settings and unblock them if you want to see more.",
      showsBanTag: false,
    });
  });

  // Someone who blocked you is "Unknown User" with no explanation: telling them would leak the block.
  it("says nothing at all when they blocked you", () => {
    expect(coveredCopy("blockedYou")).toEqual({
      title: "Unknown User",
      message: null,
      showsBanTag: false,
    });
  });

  it("has iOS's wording for a deleted account", () => {
    expect(coveredCopy("deleted")).toEqual({
      title: "Deleted User",
      message: "This User has been deleted.",
      showsBanTag: false,
    });
  });

  it("shows the ban tag only for a Togeda ban", () => {
    expect(coveredCopy("bannedFromTogeda")).toEqual({
      title: "Blocked User",
      message: "This user has been blocked from Togeda.",
      showsBanTag: true,
    });
    expect(coveredCopy("deleted").showsBanTag).toBe(false);
  });
});
