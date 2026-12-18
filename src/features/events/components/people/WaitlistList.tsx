"use client";

import { PeopleList } from "~/components/lists/PeopleList";
import { PersonRow } from "~/components/lists/PersonRow";
import { userPath } from "~/lib/links/urls";
import { useEventWaitlist } from "../../hooks/usePeopleLists";

/**
 * Waiting List (`UserWaitingListView.swift`): who is queued for a full open event, in order.
 *
 * There is nothing to do here. The backend moves people in as room appears — which is why iOS's own
 * screen has no actions either.
 */
export function WaitlistList({ eventId }: { eventId: string }) {
  const list = useEventWaitlist(eventId);

  return (
    <PeopleList
      list={list}
      emptyIcon="clock"
      emptyTitle="No one is on the waiting list"
      failedTitle="Couldn't load the waiting list"
    >
      {list.items.map((person) => (
        <li key={person.id}>
          <PersonRow
            name={`${person.firstName} ${person.lastName}`.trim()}
            photo={person.photo}
            userRole={person.userRole}
            href={userPath(person.id)}
          />
        </li>
      ))}
    </PeopleList>
  );
}
