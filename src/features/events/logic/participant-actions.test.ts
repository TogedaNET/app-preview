// SPEC rules 10-16: the whole menu matrix, from `UsersListView.swift:592-693`.
import { describe, expect, it } from "vitest";
import type { LocationStatus, ParticipantRow, ParticipantType } from "~/lib/app-api/types/events";
import { type ActionContext, participantActions } from "./participant-actions";

const row = (over: Partial<ParticipantRow> = {}): ParticipantRow => ({
  id: "u1",
  firstName: "Ada",
  lastName: "Lovelace",
  userRole: "NORMAL",
  type: "NORMAL",
  locationStatus: "NONE",
  guests: 0,
  ...over,
});

const context = (over: Partial<ActionContext> = {}): ActionContext => ({
  viewer: { id: "owner", role: "HOST" },
  isParticipating: true,
  hasEnded: false,
  paid: false,
  ...over,
});

const asRole = (role: "HOST" | "CO_HOST" | "NORMAL", over: Partial<ActionContext> = {}) =>
  context({ viewer: { id: "me", role }, ...over });

describe("participantActions (rule 10: who gets a menu at all)", () => {
  it("gives the viewer nothing on their own row", () => {
    expect(participantActions(row({ id: "me" }), asRole("HOST"))).toEqual([]);
  });

  it("gives someone who is not participating nothing", () => {
    expect(participantActions(row(), asRole("NORMAL", { isParticipating: false }))).toEqual([]);
  });

  it("gives a plain participant only Report", () => {
    expect(participantActions(row(), asRole("NORMAL"))).toEqual(["report"]);
  });
});

describe("co-host (rule 11)", () => {
  it("lets the host promote a normal participant", () => {
    expect(participantActions(row(), asRole("HOST"))).toContain("makeCoHost");
  });

  it("lets the host demote a co-host", () => {
    const actions = participantActions(row({ type: "CO_HOST" }), asRole("HOST"));
    expect(actions).toContain("removeCoHost");
    expect(actions).not.toContain("makeCoHost");
  });

  it("never offers to demote the host", () => {
    expect(participantActions(row({ type: "HOST" }), asRole("HOST"))).toEqual(["report"]);
  });

  it("does not let a co-host promote anyone", () => {
    const actions = participantActions(row(), asRole("CO_HOST"));
    expect(actions).not.toContain("makeCoHost");
    expect(actions).not.toContain("removeCoHost");
  });
});

describe("arrival (rule 12)", () => {
  const forStatus = (locationStatus: LocationStatus) =>
    participantActions(row({ locationStatus }), asRole("CO_HOST")).filter((a) =>
      ["markArrived", "markNotShown", "resetStatus"].includes(a),
    );

  it("offers the two statuses the row does not have, and a reset once it has one", () => {
    expect(forStatus("NONE")).toEqual(["markArrived", "markNotShown"]);
    expect(forStatus("ARRIVED")).toEqual(["markNotShown", "resetStatus"]);
    expect(forStatus("NOT_SHOWN")).toEqual(["markArrived", "resetStatus"]);
  });

  it("never marks a host or a co-host", () => {
    for (const type of ["HOST", "CO_HOST"] as ParticipantType[]) {
      const actions = participantActions(row({ type, locationStatus: "ARRIVED" }), asRole("HOST"));
      expect(actions).not.toContain("markArrived");
      expect(actions).not.toContain("markNotShown");
      expect(actions).not.toContain("resetStatus");
    }
  });

  it("is not offered to a plain participant", () => {
    expect(participantActions(row(), asRole("NORMAL"))).not.toContain("markArrived");
  });
});

describe("removal and refund (rules 13, 14)", () => {
  it("removes on a free event and refunds on a paid one, never both", () => {
    const free = participantActions(row(), asRole("HOST", { paid: false }));
    expect(free).toContain("remove");
    expect(free).not.toContain("refund");

    const paid = participantActions(row(), asRole("HOST", { paid: true }));
    expect(paid).toContain("refund");
    expect(paid).not.toContain("remove");
  });

  it("lets a co-host remove on a free event but never refund", () => {
    const actions = participantActions(row(), asRole("CO_HOST", { paid: false }));
    expect(actions).toContain("remove");
    expect(participantActions(row(), asRole("CO_HOST", { paid: true }))).not.toContain("refund");
  });

  it("never removes or refunds the host", () => {
    expect(participantActions(row({ type: "HOST" }), asRole("HOST", { paid: false }))).not.toContain("remove");
    expect(participantActions(row({ type: "HOST" }), asRole("HOST", { paid: true }))).not.toContain("refund");
  });

  it("lets the host refund a co-host on a paid event", () => {
    expect(participantActions(row({ type: "CO_HOST" }), asRole("HOST", { paid: true }))).toContain("refund");
  });

  it("gives a plain participant no way to remove anyone", () => {
    expect(participantActions(row(), asRole("NORMAL"))).not.toContain("remove");
  });
});

describe("report (rule 15)", () => {
  it("is on every row a participant can see, whatever their role", () => {
    for (const role of ["HOST", "CO_HOST", "NORMAL"] as const) {
      expect(participantActions(row(), asRole(role))).toContain("report");
    }
  });
});

describe("after the event has ended (rule 16)", () => {
  it("leaves a host or co-host only a reset, and only on a marked participant", () => {
    expect(participantActions(row({ locationStatus: "ARRIVED" }), asRole("HOST", { hasEnded: true }))).toEqual([
      "resetStatus",
    ]);
    expect(participantActions(row({ locationStatus: "NOT_SHOWN" }), asRole("CO_HOST", { hasEnded: true }))).toEqual([
      "resetStatus",
    ]);
  });

  it("offers nothing on an unmarked participant", () => {
    expect(participantActions(row({ locationStatus: "NONE" }), asRole("HOST", { hasEnded: true }))).toEqual([]);
  });

  it("offers nothing on a co-host's row", () => {
    expect(
      participantActions(row({ type: "CO_HOST", locationStatus: "ARRIVED" }), asRole("HOST", { hasEnded: true })),
    ).toEqual([]);
  });

  it("takes Report away from a plain participant too", () => {
    expect(participantActions(row(), asRole("NORMAL", { hasEnded: true }))).toEqual([]);
  });

  it("offers no removal or refund", () => {
    const actions = participantActions(row({ locationStatus: "ARRIVED" }), asRole("HOST", { hasEnded: true, paid: true }));
    expect(actions).not.toContain("refund");
    expect(actions).not.toContain("remove");
  });
});

describe("the order the menu draws them in", () => {
  it("follows iOS: role, arrival, refund, report, remove", () => {
    expect(participantActions(row({ locationStatus: "ARRIVED" }), asRole("HOST", { paid: false }))).toEqual([
      "makeCoHost",
      "markNotShown",
      "resetStatus",
      "report",
      "remove",
    ]);
    expect(participantActions(row({ locationStatus: "NONE" }), asRole("HOST", { paid: true }))).toEqual([
      "makeCoHost",
      "markArrived",
      "markNotShown",
      "refund",
      "report",
    ]);
  });
});
