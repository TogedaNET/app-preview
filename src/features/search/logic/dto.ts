// Shaping a backend person, event or club down to what search sends the browser, so the rest of the
// DTO never leaves the server (web-rules rule 6). Pure, and tested: the narrowing below is the
// reason this file exists, and a rule only a route enforces is a rule nobody can check.
import { given } from "~/features/feed/logic/dto";
import type { Club, MiniUser, Post, UserInfo } from "~/lib/api/types";
import type { RecentSnapshot, SearchPerson } from "~/lib/app-api/types/search";

/**
 * A person in the results. `MiniUser` also carries their occupation, their birth date and the
 * location they live in with its coordinates; a search row draws a photo, a name and a seal.
 *
 * Deleted accounts are not filtered out: iOS's search list does not filter them either, and the
 * backend is the one that decides what a search matches. The check iOS does make is on *opening* a
 * recent (`userSnapshot` below), where a deleted account is reported as gone.
 */
export function toSearchPerson(user: MiniUser): SearchPerson {
  const photo = user.profilePhotos[0];
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    userRole: user.userRole,
    ...(given(photo) ? { photo } : {}),
  };
}

/** A person's full name, as both iOS and the row write it. */
export const fullName = (person: { firstName: string; lastName: string }): string =>
  `${person.firstName} ${person.lastName}`;

/** An event as a recent remembers it: its title, its host, its first photo (iOS `RecentSearchItem(post:)`). */
export function eventSnapshot(post: Post): RecentSnapshot {
  const image = post.images[0];
  return {
    id: post.id,
    title: post.title,
    subtitle: fullName(post.owner),
    ...(given(image) ? { image } : {}),
  };
}

/** A person as a recent remembers them (iOS `RecentSearchItem(user:)`): name, photo, role. No subtitle. */
export function userSnapshot(user: UserInfo): RecentSnapshot {
  const image = user.profilePhotos[0];
  return {
    id: user.id,
    title: fullName(user),
    userRole: user.userRole,
    ...(given(image) ? { image } : {}),
  };
}

/** A club as a recent remembers it (iOS `RecentSearchItem(club:)`): title and photo. No subtitle. */
export function clubSnapshot(club: Club): RecentSnapshot {
  const image = club.images[0];
  return {
    id: club.id,
    title: club.title,
    ...(given(image) ? { image } : {}),
  };
}
