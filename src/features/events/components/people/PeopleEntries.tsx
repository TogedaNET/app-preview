"use client";

import { eventPath } from "~/lib/links/urls";
import { REQUESTS_ENTRY, WAITLIST_ENTRY } from "../../logic/join-request";
import { useEventJoinRequests, useEventWaitlist } from "../../hooks/usePeopleLists";
import { PeopleEntryRow } from "./PeopleEntryRow";

/**
 * The two entry rows, each with its own read. They are separate components so that the read happens
 * only when the row can exist at all: a paged list starts loading the moment its hook runs, and an
 * ask-to-join event has no waiting list to ask about (nor an open event any join requests).
 *
 * The waiting list read has a second job: it is the screen's copy of who is queued, which a removal
 * compares against to see who the backend moved in (rule 20).
 */
export function RequestsEntry({ eventId }: { eventId: string }) {
  const requests = useEventJoinRequests(eventId);
  return <PeopleEntryRow href={`${eventPath(eventId)}/requests`} people={requests.items} wording={REQUESTS_ENTRY} />;
}

export function WaitlistEntry({ eventId }: { eventId: string }) {
  const waitlist = useEventWaitlist(eventId);
  return <PeopleEntryRow href={`${eventPath(eventId)}/waitlist`} people={waitlist.items} wording={WAITLIST_ENTRY} />;
}
