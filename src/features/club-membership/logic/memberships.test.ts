import { describe, expect, it } from "vitest";
import { membershipStatus, type MembershipStatusFields } from "./memberships";

// 2026-12-01T10:00:00Z written as local time, so the formatted day never shifts with the time zone.
const DEC_1 = new Date(2026, 11, 1, 10, 0).toISOString();
const JAN_7 = new Date(2027, 0, 7, 10, 0).toISOString();

const row = (over: Partial<MembershipStatusFields> = {}): MembershipStatusFields => ({
  status: "ACTIVE",
  ...over,
});

describe("membershipStatus", () => {
  it("names each status", () => {
    expect(membershipStatus(row())).toEqual({ text: "Active", tone: "emerald" });
    expect(membershipStatus(row({ status: "PAST_DUE" }))).toEqual({ text: "Payment due", tone: "amber" });
    expect(membershipStatus(row({ status: "INCOMPLETE" }))).toEqual({ text: "Incomplete", tone: "amber" });
    expect(membershipStatus(row({ status: "CANCELED" }))).toEqual({ text: "Canceled", tone: "neutral" });
  });

  it("puts an ending subscription first, before the status", () => {
    expect(membershipStatus(row({ cancelAtPeriodEnd: true, currentPeriodEnd: DEC_1 }))).toEqual({
      text: "Ends 1 Dec",
      tone: "amber",
    });
  });

  it("puts an ending subscription ahead of a scheduled switch", () => {
    const sub = row({
      cancelAtPeriodEnd: true,
      currentPeriodEnd: DEC_1,
      pendingTierId: "silver",
      pendingTierStartDate: JAN_7,
    });
    expect(membershipStatus(sub).text).toBe("Ends 1 Dec");
  });

  it("names a scheduled switch by its start date", () => {
    expect(membershipStatus(row({ pendingTierId: "silver", pendingTierStartDate: JAN_7 }))).toEqual({
      text: "Switching 7 Jan",
      tone: "blue",
    });
  });

  it("ignores an empty pending tier id, as iOS's !pendingId.isEmpty does", () => {
    expect(membershipStatus(row({ pendingTierId: "", pendingTierStartDate: JAN_7 }))).toEqual({
      text: "Active",
      tone: "emerald",
    });
  });

  it("falls through to the status when the date is missing or unreadable", () => {
    expect(membershipStatus(row({ cancelAtPeriodEnd: true })).text).toBe("Active");
    expect(membershipStatus(row({ cancelAtPeriodEnd: true, currentPeriodEnd: "nonsense" })).text).toBe("Active");
    expect(membershipStatus(row({ pendingTierId: "silver" })).text).toBe("Active");
    expect(membershipStatus(row({ status: "PAST_DUE", cancelAtPeriodEnd: true })).text).toBe("Payment due");
  });

  it("does not read cancelAtPeriodEnd false as ending", () => {
    expect(membershipStatus(row({ cancelAtPeriodEnd: false, currentPeriodEnd: DEC_1 })).text).toBe("Active");
  });
});
