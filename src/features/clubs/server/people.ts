import "server-only";
import type { Club, ClubTier } from "~/lib/api/types";
import { clubGateFrom } from "../logic/people";

/**
 * What the two club people screens need to know about one club: who the viewer is to it (which
 * decides every action the rows offer), whether it asks to join, and whether it has tiers. iOS has
 * the whole `ClubDto` in hand from the page it was pushed from; a web page reads it once —
 * `getClub` (`getClubPage.ts`), which is `cache()`d, so the gate and the page share one answer.
 */
export type ClubPeopleContext = {
  clubId: string;
  title: string;
  askToJoin: boolean;
  hasTiers: boolean;
  /** `currentUserStatus === "PARTICIPATING"`: the gate on every row action (rule 5-8). */
  isParticipating: boolean;
  viewer: { id: string; isAdmin: boolean; isOwner: boolean };
};

/**
 * The context plus the club's own tiers, for the pages. `viewerId` is `user.username` — the claim
 * the backend keys people on, which `owner.id` carries — never `sub`.
 */
export function clubPeopleContext(
  club: Club,
  viewerId: string,
): { context: ClubPeopleContext; tiers: ClubTier[] } {
  const gate = clubGateFrom(club, viewerId);
  return {
    context: {
      clubId: club.id,
      title: club.title,
      askToJoin: club.askToJoin,
      hasTiers: gate.hasTiers,
      isParticipating: club.currentUserStatus === "PARTICIPATING",
      viewer: { id: viewerId, isAdmin: gate.isAdmin, isOwner: gate.isOwner },
    },
    tiers: gate.tiers,
  };
}
