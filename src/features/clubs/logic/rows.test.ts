// The club page's rules. iOS has no unit tests for any of the club views, so these cases come from
// the views themselves (`MainClubView.swift`, `ClubMembersView.swift`, `ClubView.swift:326-537`) and
// from `ios-port/club-page/SPEC.md`.
import { describe, expect, it } from "vitest";
import type { BaseLocation } from "~/lib/api/types";
import {
  type ClubViewer,
  canCreateEvent,
  canEditClub,
  chatLabel,
  clubAccessRow,
  clubLocationRow,
  memberStrip,
  membersHeading,
  shareButtonLabel,
  showsChat,
  showsExactVenue,
} from "./rows";

const viewer = (over: Partial<ClubViewer> = {}): ClubViewer => ({
  currentUserStatus: "NOT_PARTICIPATING",
  currentUserRole: "NORMAL",
  isOwner: false,
  ...over,
});

const member = viewer({ currentUserStatus: "PARTICIPATING", currentUserRole: "MEMBER" });
const admin = viewer({ currentUserStatus: "PARTICIPATING", currentUserRole: "ADMIN" });
const owner = viewer({ currentUserStatus: "PARTICIPATING", currentUserRole: "ADMIN", isOwner: true });
const waiting = viewer({ currentUserStatus: "IN_QUEUE" });

describe("membersHeading", () => {
  it("is the count alone when nobody is signed in or the mutual read failed", () => {
    expect(membersHeading(12, null)).toBe("12");
  });

  it("drops the mutual half at zero, as iOS does", () => {
    expect(membersHeading(12, 0)).toBe("12");
  });

  it("writes Mutual singular for exactly one", () => {
    expect(membersHeading(12, 1)).toBe("12 (1 Mutual)");
  });

  it("writes Mutuals above one", () => {
    expect(membersHeading(12, 3)).toBe("12 (3 Mutuals)");
  });

  it("formats big numbers on both halves", () => {
    expect(membersHeading(12_400, 2_500)).toBe("12.4K (2.5K Mutuals)");
  });
});

describe("memberStrip", () => {
  const people = Array.from({ length: 30 }, (_, i) => `u${i}`);

  it("draws at most ten faces", () => {
    expect(memberStrip(people, 30).faces).toHaveLength(10);
    expect(memberStrip(people.slice(0, 4), 4).faces).toEqual(["u0", "u1", "u2", "u3"]);
  });

  it("puts the eleventh member behind the + N tile", () => {
    expect(memberStrip(people, 30).more).toBe("u10");
  });

  it("has no tile when there is no eleventh member", () => {
    expect(memberStrip(people.slice(0, 10), 10).more).toBeNull();
    expect(memberStrip([], 0).more).toBeNull();
  });

  it("counts the tile from the club's own members count, not the page", () => {
    // 30 fetched of 2_400: iOS's label reads "+2.4K", not "+20".
    expect(memberStrip(people, 2_400).moreLabel).toBe("+2.4K");
    expect(memberStrip(people, 30).moreLabel).toBe("+20");
  });

  it("never shows a negative count", () => {
    expect(memberStrip(people.slice(0, 3), 3).moreLabel).toBe("+0");
  });
});

describe("clubAccessRow", () => {
  it("explains a public club", () => {
    expect(clubAccessRow("PUBLIC", false)).toEqual({
      title: "Public",
      subtitle: "Everyone can join the club.",
    });
  });

  it("names the approval in the title and the subtitle", () => {
    expect(clubAccessRow("PUBLIC", true)).toEqual({
      title: "Public (Ask To Join)",
      subtitle: "This club is open to the public, but you'll need approval from an admin to join.",
    });
  });

  it("explains a private club, approval or not", () => {
    expect(clubAccessRow("PRIVATE", false)).toEqual({
      title: "Private",
      subtitle: "Only invited members can join this club.",
    });
    expect(clubAccessRow("PRIVATE", true)).toEqual({
      title: "Private (Ask To Join)",
      subtitle: "Only invited members can join this club.",
    });
  });
});

describe("clubLocationRow", () => {
  const place: BaseLocation = {
    name: "Sofia, Bulgaria",
    address: "ul. Vitosha 1",
    city: "Sofia",
    country: "Bulgaria",
    latitude: 42.69,
    longitude: 23.32,
  };

  it("shows the address to someone who may see the venue", () => {
    expect(clubLocationRow(place, true)).toEqual({
      title: "Sofia, Bulgaria",
      subtitle: "ul. Vitosha 1",
    });
  });

  it("falls back to the place's name when it has no address", () => {
    expect(clubLocationRow({ ...place, address: undefined }, true).subtitle).toBe("Sofia, Bulgaria");
  });

  it("says the venue is revealed on joining to everyone else", () => {
    expect(clubLocationRow(place, false)).toEqual({
      title: "Sofia, Bulgaria",
      subtitle: "The exact location will be revealed upon joining.",
    });
  });
});

describe("showsExactVenue", () => {
  it("shows it to anybody when the club is not ask-to-join", () => {
    expect(showsExactVenue(false, null)).toBe(true);
    expect(showsExactVenue(false, viewer())).toBe(true);
  });

  it("withholds it from a visitor and a non-member of an ask-to-join club", () => {
    expect(showsExactVenue(true, null)).toBe(false);
    expect(showsExactVenue(true, viewer())).toBe(false);
    expect(showsExactVenue(true, waiting)).toBe(false);
  });

  it("shows it to a member and to the owner", () => {
    expect(showsExactVenue(true, member)).toBe(true);
    expect(showsExactVenue(true, owner)).toBe(true);
  });
});

describe("canCreateEvent", () => {
  it("needs a member", () => {
    expect(canCreateEvent("ALL", null)).toBe(false);
    expect(canCreateEvent("ALL", viewer())).toBe(false);
    expect(canCreateEvent("ALL", waiting)).toBe(false);
  });

  it("lets any member post when the club lets everyone", () => {
    expect(canCreateEvent("ALL", member)).toBe(true);
  });

  it("lets only admins post when the club says admins only", () => {
    expect(canCreateEvent("ADMINS_ONLY", member)).toBe(false);
    expect(canCreateEvent("ADMINS_ONLY", admin)).toBe(true);
  });
});

describe("showsChat and chatLabel", () => {
  it("is for members only", () => {
    expect(showsChat(null)).toBe(false);
    expect(showsChat(viewer())).toBe(false);
    expect(showsChat(waiting)).toBe(false);
    expect(showsChat(member)).toBe(true);
  });

  it("names the room the club already has", () => {
    expect(chatLabel(true)).toBe("Go To Chat");
    expect(chatLabel(false)).toBe("Create Chat");
  });
});

describe("canEditClub", () => {
  it("is the owner's alone", () => {
    expect(canEditClub(null)).toBe(false);
    expect(canEditClub(member)).toBe(false);
    expect(canEditClub(admin)).toBe(false);
    expect(canEditClub(owner)).toBe(true);
  });

  it("needs the owner to be a member too, as iOS's outer gate does", () => {
    expect(canEditClub(viewer({ isOwner: true }))).toBe(false);
  });
});

describe("shareButtonLabel", () => {
  it("invites from inside the club and shares from outside it", () => {
    expect(shareButtonLabel(member)).toBe("Invite");
    expect(shareButtonLabel(owner)).toBe("Invite");
    expect(shareButtonLabel(waiting)).toBe("Share");
    expect(shareButtonLabel(viewer())).toBe("Share");
    expect(shareButtonLabel(null)).toBe("Share");
  });
});
