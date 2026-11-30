// Which page the club sheet opens on, and what a club action did (iOS ClubJoinModel).
import type { ParticipantStatus } from "~/lib/api/types";

/** The steps a join walks through. */
export type ClubJoinStep = "request" | "join" | "tiers" | "review";

/** Every page the club sheet can show. */
export type ClubSheetPage =
  | ClubJoinStep
  | "resultJoined"
  | "resultRequested"
  | "leave"
  | "cancelRequest"
  | "owner"
  | "removed";

/** The club facts the entry reads. A signed-out visitor is NOT_PARTICIPATING. */
export type ClubEntryFacts = {
  currentUserStatus: ParticipantStatus | "NONE";
  askToJoin: boolean;
  hasTiers: boolean;
  bannedForCurrentUser: boolean;
  membersCount: number;
};

export const CLUB_REMOVED_MESSAGE = "You can't join this club again unless an admin lets you back in.";

/** Decided once when the sheet opens. A tier club's member never gets this sheet: they get the tier manager. */
export function clubSheetEntry(
  club: ClubEntryFacts,
  isOwner: boolean,
): { first: ClubSheetPage; journey: ClubJoinStep[] } {
  if (isOwner) return { first: "owner", journey: [] };
  switch (club.currentUserStatus) {
    case "IN_QUEUE":
      return { first: "cancelRequest", journey: [] };
    case "PARTICIPATING":
      return { first: "leave", journey: [] };
    default:
      if (club.bannedForCurrentUser) return { first: "removed", journey: [] };
      // An approval club takes a plain request; the tier is picked once the user is in.
      if (club.askToJoin) return { first: "request", journey: ["request"] };
      if (club.hasTiers) return { first: "tiers", journey: ["tiers", "review"] };
      return { first: "join", journey: ["join"] };
  }
}

const isJoinStep = (page: ClubSheetPage): page is ClubJoinStep =>
  page === "request" || page === "join" || page === "tiers" || page === "review";

/** The thin progress bar: none for one-step journeys; a result counts as the last step. */
export function progress(
  journey: readonly ClubJoinStep[],
  stack: readonly ClubSheetPage[],
): { step: number; count: number } | null {
  if (journey.length <= 1) return null;
  const current = stack[stack.length - 1];
  if (current === "resultJoined" || current === "resultRequested") {
    return { step: journey.length, count: journey.length };
  }
  const lastStep = [...stack].reverse().find(isJoinStep);
  if (!lastStep) return null;
  const index = journey.indexOf(lastStep);
  return index < 0 ? null : { step: index + 1, count: journey.length };
}

/** A club that approves its members queues the request; otherwise the user is in. */
export function assumeJoined<C extends ClubEntryFacts>(club: C): C {
  if (club.askToJoin) return { ...club, currentUserStatus: "IN_QUEUE" };
  return { ...club, currentUserStatus: "PARTICIPATING", membersCount: club.membersCount + 1 };
}

export function assumeLeft<C extends ClubEntryFacts & { currentUserRole?: unknown }>(club: C): C {
  return {
    ...club,
    currentUserStatus: "NOT_PARTICIPATING",
    membersCount: Math.max(0, club.membersCount - 1),
    currentUserRole: undefined,
  };
}

export function assumeRequestCancelled<C extends ClubEntryFacts>(club: C): C {
  return { ...club, currentUserStatus: "NOT_PARTICIPATING" };
}
