// Everything the other-person profile decides from the friendship status and the two genders
// (iOS `UserProfileView.swift`, `Sheets/AcceptDenySheet.swift`). Pure: no React, no server imports.
import type { CoveredReason, PublicUser } from "~/lib/app-api/types/users";

type Status = PublicUser["currentFriendshipStatus"];
type Gender = PublicUser["gender"];

/** What the one button does when pressed. `none` is the state with nothing to offer yet. */
export type PrimaryAction = "remove" | "send" | "respond" | "cancel" | "none";

/**
 * The first action button (`UserProfileView.swift:268-318`).
 *
 * iOS lists four statuses and falls through to "Loading..." for anything else — which includes
 * both blocked statuses, though a blocked profile never draws this row.
 */
export function primaryButton(status: Status | null): { label: string; action: PrimaryAction } {
  switch (status) {
    case "FRIENDS":
      return { label: "Friends", action: "remove" };
    case "NOT_FRIENDS":
      return { label: "Add Friend", action: "send" };
    case "RECEIVED_FRIEND_REQUEST":
      return { label: "Respond", action: "respond" };
    case "SENT_FRIEND_REQUEST":
      return { label: "Cancel", action: "cancel" };
    default:
      return { label: "Loading...", action: "none" };
  }
}

/** Message for friends, Share for everyone else (`:320-346`). */
export function secondButton(status: Status | null): "message" | "share" {
  return status === "FRIENDS" ? "message" : "share";
}

/**
 * The emoji on the Accept and Deny rows, chosen from the viewer's gender and the owner's
 * (`AcceptDenySheet.swift:17-41`). Either one missing falls back to the last pair, as iOS's `else`
 * branch does.
 */
export function respondEmoji(
  viewer: Gender | null,
  owner: Gender | null,
): { accept: string; deny: string } {
  if (viewer === "MALE" && owner === "MALE") return { accept: "🤝", deny: "🫡" };
  if (viewer === "MALE" && owner === "FEMALE") return { accept: "😉", deny: "🫠" };
  if (viewer === "FEMALE" && owner === "FEMALE") return { accept: "✨", deny: "🫣" };
  if (viewer === "FEMALE" && owner === "MALE") return { accept: "😎", deny: "🏋️" };
  return { accept: "😁", deny: "😟" };
}

/**
 * The no-shows line's tone: grey below 5, yellow from 5 through 9, red at 10 and above
 * (`UserProfileView.swift:221-222`).
 */
export function noShowTone(noShows: number): "muted" | "warn" | "danger" {
  if (noShows < 5) return "muted";
  if (noShows < 10) return "warn";
  return "danger";
}

/**
 * The line under the Friends count, or null when there is nothing to say (`:186-190`).
 *
 * iOS pluralises on `> 1`, so one mutual reads "1 Mutual".
 */
export function mutualsLabel(mutuals: number): string | null {
  if (mutuals <= 0) return null;
  return `${mutuals} ${mutuals > 1 ? "Mutuals" : "Mutual"}`;
}

/** What a tap on a locked Events count says (`:996`). */
export const lockedEventsMessage = (firstName: string): string =>
  `Only friends can see ${firstName}'s events`;

/**
 * The covered profile's words (`:101`, `:103`, `:645`, `:718`).
 *
 * Only a block you made yourself gets a message: iOS draws the line for `BLOCKED_BY_YOU` only
 * (`:717-724`), and there is nothing honest to tell someone who has been blocked.
 */
export function coveredCopy(reason: CoveredReason): {
  title: string;
  message: string | null;
  showsBanTag: boolean;
} {
  switch (reason) {
    case "blockedByYou":
      return {
        title: "Blocked User",
        message: "You have blocked this user. Go to settings and unblock them if you want to see more.",
        showsBanTag: false,
      };
    case "blockedYou":
      return { title: "Unknown User", message: null, showsBanTag: false };
    case "deleted":
      return { title: "Deleted User", message: "This User has been deleted.", showsBanTag: false };
    case "bannedFromTogeda":
      return {
        title: "Blocked User",
        message: "This user has been blocked from Togeda.",
        showsBanTag: true,
      };
  }
}
