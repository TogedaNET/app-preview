"use client";

import { useQuery } from "@tanstack/react-query";
import { CardGrid } from "~/components/lists/CardGrid";
import type { PagedList } from "~/components/lists/PeopleList";
import { EmptyState } from "~/components/ui/EmptyState";
import { ClubCard } from "~/features/feed/components/ClubCard";
import { EventCard } from "~/features/feed/components/EventCard";
import { meQuery } from "~/lib/query/users";
import type { ClubCardData, EventCardData } from "~/lib/app-api/types/users";
import { useUserClubs, useUserEvents } from "../hooks/useUserLists";

/**
 * All of somebody's events or clubs (iOS `AllUserEventsView`, `AllUserGroupsView`), reached from
 * the profile's Events count and the two strips' View All.
 *
 * Two components rather than one with a `kind`, because a hook cannot be called conditionally: a
 * single component would have to call both hooks and throw one away, which fetched the other list
 * too — an extra profile read and list read per page, a 403 collected for a list nobody asked for,
 * and double the rate-limit spend. SPEC rule 18 says a hidden list is not requested at all.
 */
export function UserList({ userId, kind }: { userId: string; kind: "events" | "clubs" }) {
  return kind === "events" ? <EventsList userId={userId} /> : <ClubsList userId={userId} />;
}

function EventsList({ userId }: { userId: string }) {
  const list = useUserEvents(userId);
  const me = useQuery(meQuery());
  if (refused(list)) return <PrivateList title="These events are private" />;
  return (
    <CardGrid
      list={list}
      failedTitle="Couldn't load their events"
      emptyTitle="No events yet"
      emptyIcon="calendar"
      lastPageLabel="No more posts"
    >
      {list.items.map((event) => (
        <li key={event.id}>
          <EventCard event={event} viewerId={me.data?.id ?? ""} />
        </li>
      ))}
    </CardGrid>
  );
}

function ClubsList({ userId }: { userId: string }) {
  const list = useUserClubs(userId);
  if (refused(list)) return <PrivateList title="These clubs are private" />;
  return (
    <CardGrid
      list={list}
      failedTitle="Couldn't load their clubs"
      emptyTitle="No clubs yet"
      emptyIcon="user-group"
      lastPageLabel="No more clubs"
    >
      {list.items.map((club) => (
        <li key={club.id}>
          <ClubCard club={club} />
        </li>
      ))}
    </CardGrid>
  );
}

/** The owner keeps this list to friends: the route answered 403 (`getPublicProfile`'s locks). */
const refused = (list: PagedList<EventCardData | ClubCardData>) =>
  list.loadFailed && list.failedStatus === 403;

/**
 * The refusal, which the shared grid knows nothing about: a 403 is the owner's privacy setting and
 * anything else is our problem, so they are told apart by the status. Saying "private" after a
 * dropped connection would invent a setting they may not have.
 */
function PrivateList({ title }: { title: string }) {
  return <EmptyState icon="lock-closed" title={title} message="Only friends can see this." />;
}
