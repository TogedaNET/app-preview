"use client";

import { PeopleList } from "~/components/lists/PeopleList";
import { Toast } from "~/components/ui/Toast";
import { useClubRequests } from "../../hooks/useClubPeopleLists";
import { useClubRequestActions } from "../../hooks/useClubRequestActions";
import { ClubRequestRowView } from "./ClubRequestRowView";

/** Join Requests (`ClubJoinRequestsView.swift`): the people waiting for an admin's answer. */
export function ClubRequests({ clubId }: { clubId: string }) {
  const list = useClubRequests(clubId);
  const { busy, notice, dismissNotice, decide } = useClubRequestActions(clubId);

  return (
    <>
      <PeopleList
        list={list}
        skeleton="request"
        emptyIcon="inbox"
        emptyTitle="No join requests right now"
        failedTitle="Couldn't load the join requests"
      >
        {list.items.map((row) => (
          <li key={row.id}>
            <ClubRequestRowView row={row} busy={busy} onDecide={(action) => void decide(row, action)} />
          </li>
        ))}
      </PeopleList>

      {notice && <Toast message={notice.message} tone={notice.tone} onDone={dismissNotice} />}
    </>
  );
}
