"use client";

import { PeopleEntryRow } from "~/features/events/components/people/PeopleEntryRow";
import { REQUESTS_ENTRY } from "~/features/events/logic/join-request";
import { useBannedList } from "~/features/moderation/hooks/useBannedPeople";
import { BANNED_ENTRY } from "~/features/moderation/logic/banned-list";
import { clubPath } from "~/lib/links/urls";
import { useClubRequests } from "../../hooks/useClubPeopleLists";

/**
 * The two rows above the members list, each with its own read. They are separate components so that
 * the read happens only when the row can exist at all: a paged list starts loading the moment its
 * hook runs, and only an admin of an ask-to-join club has join requests to answer.
 *
 * `PeopleEntryRow` and `REQUESTS_ENTRY` come from `features/events` because iOS has **one**
 * `UserRequestTab`, used verbatim by both screens (`ClubMembersListView.swift:119`). Both belong in
 * `components/lists/` once somebody folds the list primitives together; 3.3's note asks for the same
 * of `PeopleList`.
 */
export function ClubRequestsEntry({ clubId }: { clubId: string }) {
  const requests = useClubRequests(clubId);
  return <PeopleEntryRow href={`${clubPath(clubId)}/requests`} people={requests.items} wording={REQUESTS_ENTRY} />;
}

/** Into 3.4's banned list. It draws nothing while nobody is banned, so the role is the whole gate. */
export function ClubBansEntry({ clubId }: { clubId: string }) {
  const bans = useBannedList("club", clubId);
  return <PeopleEntryRow href={`${clubPath(clubId)}/bans`} people={bans.items} wording={BANNED_ENTRY} />;
}
