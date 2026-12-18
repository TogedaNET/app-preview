// Shaping a backend event or club down to what a compact card draws, so the rest of the DTO never
// leaves the server (web-rules rule 6): the owner's birth date, photos, occupation and location,
// the entity's description and exact coordinates, chat ids, payment, tiers and preview members.
//
// Every optional field goes through `given`, because the backend sends an explicit `null` where the
// spec says the field may be absent: `=== undefined` let a null through and the strips on /profile
// drew "3/null" where a participant count belongs.
import { given } from "~/features/feed/logic/dto";
import type { Club, Post } from "~/lib/api/types";
import type { ClubCardData, EventCardData } from "~/lib/app-api/types/users";

export function toEventCard(post: Post): EventCardData {
  return {
    id: post.id,
    title: post.title,
    status: post.status,
    participantsCount: post.participantsCount,
    ...(given(post.maximumPeople) ? { maximumPeople: post.maximumPeople } : {}),
    ...(given(post.fromDate) ? { fromDate: post.fromDate } : {}),
    image: post.images[0] ?? null,
    owner: { id: post.owner.id, firstName: post.owner.firstName, lastName: post.owner.lastName },
    location: {
      name: post.location.name,
      ...(given(post.location.city) ? { city: post.location.city } : {}),
      ...(given(post.location.state) ? { state: post.location.state } : {}),
      ...(given(post.location.country) ? { country: post.location.country } : {}),
    },
  };
}

export function toClubCard(club: Club): ClubCardData {
  return {
    id: club.id,
    title: club.title,
    accessibility: club.accessibility,
    askToJoin: club.askToJoin,
    membersCount: club.membersCount,
    ...(given(club.currentUserRole) ? { currentUserRole: club.currentUserRole } : {}),
    image: club.images[0] ?? null,
    owner: { id: club.owner.id, firstName: club.owner.firstName, lastName: club.owner.lastName },
    location: { name: club.location.name },
  };
}
