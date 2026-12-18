// What a feed card shows and what its buttons do (iOS PostCell, ClubCell). Pure: no React and no
// server imports, so the cards, the routes and the tests share it.
import type { ParticipantStatus } from "~/lib/api/types";
import type { ClubStatusResponse } from "~/lib/app-api/types/clubs";

/** The join icon is filled once the viewer is in or waiting (`PostCell.swift:173`). */
export function joinIconFilled(status: ParticipantStatus | "NONE"): boolean {
  return status === "PARTICIPATING" || status === "IN_QUEUE";
}

/**
 * Whether the viewer may be shown the way there (`PostCell.swift:179`): they are in, or the event
 * takes anyone. On the web this also decides whether the coordinates leave the server at all, so an
 * ask-to-join event's exact place is not in a payload its viewer could read.
 */
export function directionsAllowed(event: {
  currentUserStatus: ParticipantStatus | "NONE";
  askToJoin: boolean;
}): boolean {
  return event.currentUserStatus === "PARTICIPATING" || !event.askToJoin;
}

/**
 * The line under a club's title, from its preview members' first names
 * (`ClubCell.swift:186-203`). Three or more is "and more", however many there are.
 */
export function memberCountLabel(firstNames: readonly string[]): string {
  const [first, second] = firstNames;
  if (first === undefined) return "";
  if (second === undefined) return first;
  return firstNames.length > 2 ? `${first}, ${second} and more` : `${first}, ${second}`;
}

/**
 * What a club card's join icon does (`ClubCell.swift:74-96`): the owner goes to the club, a member
 * of a club with tiers gets the tier manager, everyone else gets the join sheet.
 */
export function clubCardAction(status: Pick<ClubStatusResponse, "currentUserStatus" | "hasTiers" | "isOwner">):
  | "page"
  | "manager"
  | "join" {
  if (status.isOwner) return "page";
  if (status.currentUserStatus === "PARTICIPATING" && status.hasTiers) return "manager";
  return "join";
}

/** How many people are going: "12" or "12/30", each number through `formatBigNumbers` (SPEC rule 11). */
export function participantsLabel(
  count: string,
  maximum: string | null,
): string {
  return maximum === null ? count : `${count}/${maximum}`;
}
