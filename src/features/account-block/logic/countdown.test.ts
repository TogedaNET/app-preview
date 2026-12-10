import { describe, expect, it } from "vitest";
import {
  APPEAL_MAX_LENGTH,
  COOLDOWN_SECONDS,
  appealButtonLabel,
  canSendAppeal,
  capAppealText,
  countdownText,
  hasReason,
  isCaseActive,
  reasonNeedsToggle,
  refreshButtonLabel,
} from "./countdown";

// iOS has no unit test for BlockedDeviceView, so these cases come from the rules in
// ios-port/account-block/SPEC.md, each citing the Swift line it was read from.

describe("the cooldown constants match iOS", () => {
  it("is 5 minutes for both the refresh and the appeal (BlockedDeviceView.swift:23)", () => {
    expect(COOLDOWN_SECONDS).toBe(300);
  });

  it("caps the appeal at 4000 characters (:147, AppealRequestDto.maxLength)", () => {
    expect(APPEAL_MAX_LENGTH).toBe(4000);
  });
});

describe("countdownText (:212)", () => {
  it("writes minutes then zero-padded seconds", () => {
    expect(countdownText(300)).toBe("5:00");
    expect(countdownText(61)).toBe("1:01");
    expect(countdownText(60)).toBe("1:00");
    expect(countdownText(9)).toBe("0:09");
    expect(countdownText(0)).toBe("0:00");
  });

  it("never goes negative, however the ticker lands", () => {
    expect(countdownText(-1)).toBe("0:00");
    expect(countdownText(-300)).toBe("0:00");
  });

  it("floors a fractional second rather than showing it", () => {
    expect(countdownText(9.9)).toBe("0:09");
  });
});

describe("refreshButtonLabel (:196)", () => {
  it("offers the refresh when nothing is counting", () => {
    expect(refreshButtonLabel(0)).toBe("Refresh status");
  });

  it("counts down while the cooldown runs", () => {
    expect(refreshButtonLabel(300)).toBe("Refresh in 5:00");
    expect(refreshButtonLabel(125)).toBe("Refresh in 2:05");
    expect(refreshButtonLabel(1)).toBe("Refresh in 0:01");
  });
});

describe("appealButtonLabel (:215-220)", () => {
  it("says Send appeal until one is on the case", () => {
    expect(appealButtonLabel({ seconds: 0, sent: false })).toBe("Send appeal");
  });

  it("says Send again once one has been sent", () => {
    expect(appealButtonLabel({ seconds: 0, sent: true })).toBe("Send again");
  });

  it("counts down after a send", () => {
    expect(appealButtonLabel({ seconds: 300, sent: true })).toBe("Send again in 5:00");
    expect(appealButtonLabel({ seconds: 61, sent: true })).toBe("Send again in 1:01");
  });
});

describe("canSendAppeal (:182-184)", () => {
  it("needs something to send", () => {
    expect(canSendAppeal({ text: "", seconds: 0 })).toBe(false);
    expect(canSendAppeal({ text: "   \n\t ", seconds: 0 })).toBe(false);
    expect(canSendAppeal({ text: "hi", seconds: 0 })).toBe(true);
  });

  it("waits out the cooldown", () => {
    expect(canSendAppeal({ text: "hi", seconds: 1 })).toBe(false);
    expect(canSendAppeal({ text: "hi", seconds: 300 })).toBe(false);
  });
});

describe("capAppealText (:147-149)", () => {
  it("leaves text within the cap alone", () => {
    const text = "a".repeat(APPEAL_MAX_LENGTH);
    expect(capAppealText(text)).toBe(text);
    expect(capAppealText("short")).toBe("short");
  });

  it("truncates what runs past it", () => {
    expect(capAppealText("a".repeat(5000))).toHaveLength(APPEAL_MAX_LENGTH);
  });
});

describe("reasonNeedsToggle (:300)", () => {
  it("shows no toggle at the threshold and one past it", () => {
    expect(reasonNeedsToggle("a".repeat(320))).toBe(false);
    expect(reasonNeedsToggle("a".repeat(321))).toBe(true);
  });

  it("shows no toggle for a one-line reason", () => {
    expect(reasonNeedsToggle("Fake Profile")).toBe(false);
  });
});

describe("hasReason (:126)", () => {
  it("skips the row when the backend sent nothing worth showing", () => {
    expect(hasReason(undefined)).toBe(false);
    expect(hasReason("")).toBe(false);
    expect(hasReason("   ")).toBe(false);
    expect(hasReason("Fake Profile")).toBe(true);
  });
});

describe("isCaseActive (:264)", () => {
  it('lets the person go only on "active"', () => {
    expect(isCaseActive("active")).toBe(true);
  });

  it("keeps them on the page for every other status, and for none at all", () => {
    expect(isCaseActive("blocked")).toBe(false);
    expect(isCaseActive("BLOCK_PENDING")).toBe(false);
    expect(isCaseActive("ACTIVE")).toBe(false); // the backend's own casing, not a match
    expect(isCaseActive("")).toBe(false);
    expect(isCaseActive(undefined)).toBe(false);
  });
});
