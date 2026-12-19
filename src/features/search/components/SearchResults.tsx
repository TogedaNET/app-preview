"use client";

import type { ReactNode } from "react";
import { InfiniteList } from "~/components/lists/InfiniteList";
import { PersonRow } from "~/components/lists/PersonRow";
import { PersonRowSkeleton } from "~/components/lists/PersonRowSkeleton";
import { Button } from "~/components/ui/Button";
import { EmptyState } from "~/components/ui/EmptyState";
import { Skeleton } from "~/components/ui/Skeleton";
import { ClubCard } from "~/features/feed/components/ClubCard";
import { EventCard } from "~/features/feed/components/EventCard";
import type { RecentSnapshot } from "~/lib/app-api/types/search";
import { userPath } from "~/lib/links/urls";
import { useClubSearch, useEventSearch, usePeopleSearch } from "../hooks/useSearchResults";
import { clubRecent, eventRecent, personRecent } from "../logic/recents";
import { isAwaiting, noResultsMessage, noResultsTitle, type SearchSegment } from "../logic/segments";

/**
 * Results are scanned, not browsed, so they go two-up on a phone (the profile's strips do the same)
 * rather than one-up like its View-all lists, where a single card fills the screen. iOS fits eight
 * search rows on a phone; this fits four cards, and each one says far more than iOS's row.
 */
const GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4";

type Props = {
  /** The settled query these results are for. */
  query: string;
  /** What is in the box right now, trimmed — ahead of `query` while someone is still typing. */
  typed: string;
  /** Remembers what was opened, so it shows up in Recent (iOS adds it as the tap happens). */
  remember: (item: RecentSnapshot) => void;
};

export function EventResults({ query, typed, remember, viewerId }: Props & { viewerId: string }) {
  const list = useEventSearch(query);
  if (awaiting(typed, query, list.hasLoaded)) return <CardSkeleton />;

  return (
    <InfiniteList
      list={list}
      label="Events found"
      className={GRID}
      itemKey={(event) => event.id}
      renderItem={(event) => (
        <Opened onOpen={() => remember(eventRecent(event))}>
          <EventCard event={event} viewerId={viewerId} />
        </Opened>
      )}
      skeleton={<CardSkeleton />}
      failed={<Failed onRetry={() => void list.refresh()} />}
      empty={<NoResults segment="events" query={query} />}
      lastPageLabel="No more results"
    />
  );
}

export function PeopleResults({ query, typed, remember }: Props) {
  const list = usePeopleSearch(query);
  if (awaiting(typed, query, list.hasLoaded)) return <PersonRowSkeleton />;

  return (
    <InfiniteList
      list={list}
      label="People found"
      className="divide-y divide-hairline"
      itemKey={(person) => person.id}
      renderItem={(person) => (
        <Opened onOpen={() => remember(personRecent(person))}>
          <PersonRow
            name={`${person.firstName} ${person.lastName}`}
            photo={person.photo}
            userRole={person.userRole}
            href={userPath(person.id)}
            size={50}
          />
        </Opened>
      )}
      skeleton={<PersonRowSkeleton />}
      failed={<Failed onRetry={() => void list.refresh()} />}
      empty={<NoResults segment="people" query={query} />}
      lastPageLabel="No more results"
    />
  );
}

export function ClubResults({ query, typed, remember }: Props) {
  const list = useClubSearch(query);
  if (awaiting(typed, query, list.hasLoaded)) return <CardSkeleton />;

  return (
    <InfiniteList
      list={list}
      label="Clubs found"
      className={GRID}
      itemKey={(club) => club.id}
      renderItem={(club) => (
        <Opened onOpen={() => remember(clubRecent(club))}>
          <ClubCard club={club} />
        </Opened>
      )}
      skeleton={<CardSkeleton />}
      failed={<Failed onRetry={() => void list.refresh()} />}
      empty={<NoResults segment="clubs" query={query} />}
      lastPageLabel="No more results"
    />
  );
}

/**
 * iOS's `isAwaitingResults`: the skeleton stays up from the first keystroke, through the one-second
 * wait and the request after it. `searched` is the query whose first page has answered — or failed,
 * which is why `hasLoaded` rather than a success flag decides it.
 */
const awaiting = (typed: string, query: string, hasLoaded: boolean) =>
  isAwaiting(typed, hasLoaded ? query : null);

/** The thing was opened: remembered as the click happens, wherever it came from (mouse or keyboard). */
function Opened({ onOpen, children }: { onOpen: () => void; children: ReactNode }) {
  return <span onClickCapture={onOpen}>{children}</span>;
}

/**
 * The shape of the segment's own list, for the second between the first keystroke and the settled
 * query: no list exists to ask yet, and the recents must not flash back (iOS rule 6).
 */
export function ResultsSkeleton({ segment }: { segment: SearchSegment }) {
  return segment === "people" ? <PersonRowSkeleton /> : <CardSkeleton />;
}

/** Six cards' worth of shape, as the profile's lists draw while their first page loads. */
function CardSkeleton() {
  return (
    <div className={GRID} aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} delay={i * 50} className="aspect-2/3 w-full rounded-2xl" />
      ))}
    </div>
  );
}

/** iOS shows "No events found" here after a failed load too; the web says what actually happened. */
function Failed({ onRetry }: { onRetry: () => void }) {
  return (
    <EmptyState
      icon="exclamation-circle"
      title="Couldn't load the results"
      message="Check your connection and try again."
      action={
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      }
    />
  );
}

function NoResults({ segment, query }: { segment: SearchSegment; query: string }) {
  return (
    <EmptyState
      icon="magnifying-glass"
      title={noResultsTitle(segment)}
      message={noResultsMessage(segment, query)}
    />
  );
}
