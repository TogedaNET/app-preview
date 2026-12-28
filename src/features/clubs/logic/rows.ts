// The club page's rules, as iOS writes them (`MainClubView`, `ClubMembersView`, `ClubEventsView`,
// `ClubView.navbar`). Pure: the page renders what these return, so every rule has a test instead of
// hiding in JSX.
import type { Accessibility, BaseLocation, ClubMemberRole, ClubPermissions } from "~/lib/api/types";
import { formatBigNumbers } from "~/lib/format/numbers";
import { locationCityAndCountry } from "~/lib/format/text";

/** A row: a bold line and the grey line under it. */
export type Row = { title: string; subtitle: string };

/** How many faces the members strip draws before the "+ N" tile (`ClubMembersView.swift:55`). */
export const MEMBER_FACES = 10;

/**
 * The club's standing for this viewer, as both the buttons and the top bar read it. `null` means
 * nobody is signed in — the page then shows what a visitor may do.
 */
export type ClubViewer = {
  currentUserStatus: "NONE" | "NOT_PARTICIPATING" | "IN_QUEUE" | "PARTICIPATING";
  currentUserRole: ClubMemberRole | "NORMAL";
  isOwner: boolean;
};

const isMember = (viewer: ClubViewer | null): boolean => viewer?.currentUserStatus === "PARTICIPATING";

/**
 * The members header's count line: "12", and "(3 Mutuals)" after it
 * (`ClubMembersView.swift:25-31`). iOS shows the mutual half only when there is at least one, and
 * writes "Mutual" singular for anything that is not above 1.
 */
export function membersHeading(count: number, mutuals: number | null): string {
  const people = formatBigNumbers(count);
  if (mutuals === null || mutuals <= 0) return people;
  return `${people} (${formatBigNumbers(mutuals)} ${mutuals > 1 ? "Mutuals" : "Mutual"})`;
}

/**
 * The strip's faces and the "+ N" tile over the next one. iOS draws avatars at indices 0–9 and the
 * tile at index 10, whose label counts from the *club's* own members count
 * (`ClubMembersView.swift:54-80`) — so a club of 40 reads "+30" even though only 30 were fetched.
 * The tile is absent when the strip has no 11th member to draw it over.
 */
export function memberStrip<T>(members: readonly T[], membersCount: number): { faces: T[]; more: T | null; moreLabel: string } {
  const faces = members.slice(0, MEMBER_FACES);
  const more = members[MEMBER_FACES] ?? null;
  return { faces, more, moreLabel: `+${formatBigNumbers(Math.max(0, membersCount - MEMBER_FACES))}` };
}

/**
 * The access row. iOS puts "Public"/"Private" and a separate "Ask to join" chip under the club's
 * title (`MainClubView.swift:53-67`); the web says it in one row, with the event page's own
 * sentences so both entity pages read alike.
 */
export function clubAccessRow(accessibility: Accessibility, askToJoin: boolean): Row {
  const name = accessibility === "PRIVATE" ? "Private" : "Public";
  const subtitle =
    accessibility === "PRIVATE"
      ? "Only invited members can join this club."
      : askToJoin
        ? "This club is open to the public, but you'll need approval from an admin to join."
        : "Everyone can join the club.";
  return { title: askToJoin ? `${name} (Ask To Join)` : name, subtitle };
}

/** The location row: the city and country, then the address — or what replaces it. */
export function clubLocationRow(location: BaseLocation, exact: boolean): Row {
  return {
    title: locationCityAndCountry(location),
    subtitle: exact
      ? (location.address ?? location.name)
      : "The exact location will be revealed upon joining.",
  };
}

/**
 * Whether the page may show this viewer the club's exact venue. iOS shows it to everybody
 * (`ClubLocationView.swift:27`); the web withholds it from someone who is not in an ask-to-join
 * club, the same way 3.1 withholds an event's venue, and sends a coarse point instead.
 */
export function showsExactVenue(askToJoin: boolean, viewer: ClubViewer | null): boolean {
  if (!askToJoin) return true;
  return isMember(viewer) || viewer?.isOwner === true;
}

/**
 * The + button: a member of a club that lets everyone post, or a club admin
 * (`ClubView.swift:337-349`, nested by commit `fb3b549`).
 */
export function canCreateEvent(permissions: ClubPermissions, viewer: ClubViewer | null): boolean {
  if (!isMember(viewer)) return false;
  return permissions === "ALL" || viewer?.currentUserRole === "ADMIN";
}

/** The chat pill: any member (`ClubView.swift:352`). */
export function showsChat(viewer: ClubViewer | null): boolean {
  return isMember(viewer);
}

/** Its label, by whether the club already has a chat room (`ClubView.swift:352,375,398`). */
export function chatLabel(hasChatRoom: boolean): string {
  return hasChatRoom ? "Go To Chat" : "Create Chat";
}

/** The pencil: the owner, who iOS also requires to be a member (`ClubView.swift:337,406`). */
export function canEditClub(viewer: ClubViewer | null): boolean {
  return isMember(viewer) && viewer?.isOwner === true;
}

/** The second button beside the primary one (`MainClubView.swift:82,104,173`). */
export function shareButtonLabel(viewer: ClubViewer | null): "Invite" | "Share" {
  return isMember(viewer) ? "Invite" : "Share";
}
