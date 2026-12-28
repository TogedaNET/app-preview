import { describe, expect, it } from "vitest";
import { canReview, ratesTheEvent, reviewAccess, reviewRefusal, type ReviewSubject } from "./entry";

const ended: ReviewSubject = {
  role: "NORMAL",
  status: "HAS_ENDED",
  participating: true,
  participantsCount: 6,
};

describe("reviewAccess (ParticipantsEventReview.swift:20-35)", () => {
  it("sends a guest to the stars first", () => {
    expect(reviewAccess(ended)).toBe("stars");
  });

  it("sends a co-host to the stars too: iOS tests `!= .HOST` (`:27`)", () => {
    expect(reviewAccess({ ...ended, role: "CO_HOST", participating: false })).toBe("stars");
  });

  it("sends a host straight to the participants (`:29`)", () => {
    expect(reviewAccess({ ...ended, role: "HOST", participating: false })).toBe("participants");
  });

  it("has nothing for a host whose event had only them (SPEC rule 6)", () => {
    expect(reviewAccess({ ...ended, role: "HOST", participantsCount: 1 })).toBe("nobody");
    expect(reviewAccess({ ...ended, role: "HOST", participantsCount: 0 })).toBe("nobody");
  });

  it("turns away somebody who was not there (SPEC decision D1)", () => {
    expect(reviewAccess({ ...ended, participating: false })).toBe("notYours");
  });

  it("turns away a participant while the event is still to come or running", () => {
    expect(reviewAccess({ ...ended, status: "NOT_STARTED" })).toBe("notEnded");
    expect(reviewAccess({ ...ended, status: "HAS_STARTED" })).toBe("notEnded");
  });

  it("says 'not yours' before 'not ended' for a stranger: the permanent no comes first", () => {
    expect(reviewAccess({ ...ended, participating: false, status: "HAS_STARTED" })).toBe("notYours");
  });

  it("lets a host review an event that has ended even before it starts being listed as such", () => {
    expect(reviewAccess({ ...ended, role: "HOST", status: "HAS_STARTED" })).toBe("notEnded");
  });
});

describe("reviewRefusal — the half a route can check", () => {
  it("passes a host, a co-host and a participant on an ended event", () => {
    expect(reviewRefusal({ role: "HOST", status: "HAS_ENDED", participating: false })).toBeNull();
    expect(reviewRefusal({ role: "CO_HOST", status: "HAS_ENDED", participating: false })).toBeNull();
    expect(reviewRefusal({ role: "NORMAL", status: "HAS_ENDED", participating: true })).toBeNull();
  });

  it("does not care how many people came: a host with nobody still clears the prompt", () => {
    expect(reviewRefusal({ role: "HOST", status: "HAS_ENDED", participating: false })).toBeNull();
  });

  it("refuses a stranger and an event that has not ended", () => {
    expect(reviewRefusal({ role: "NORMAL", status: "HAS_ENDED", participating: false })).toBe("notYours");
    expect(reviewRefusal({ role: "NORMAL", status: "HAS_STARTED", participating: true })).toBe("notEnded");
  });
});

describe("ratesTheEvent (RateParticipantsView.swift:118)", () => {
  it("is everybody but the host", () => {
    expect(ratesTheEvent("NORMAL")).toBe(true);
    expect(ratesTheEvent("CO_HOST")).toBe(true);
    expect(ratesTheEvent("HOST")).toBe(false);
  });
});

describe("canReview — the event page's entry (adaptation A6)", () => {
  it("offers the flow to everyone who has something to do in it", () => {
    expect(canReview(ended)).toBe(true);
    expect(canReview({ ...ended, role: "HOST", participantsCount: 1 })).toBe(true);
  });

  it("offers nothing to a stranger or before the event has ended", () => {
    expect(canReview({ ...ended, participating: false })).toBe(false);
    expect(canReview({ ...ended, status: "NOT_STARTED" })).toBe(false);
  });
});
