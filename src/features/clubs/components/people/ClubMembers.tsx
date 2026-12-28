"use client";

import { useState } from "react";
import { PeopleList } from "~/components/lists/PeopleList";
import { SearchField } from "~/components/lists/SearchField";
import { Tabs } from "~/components/ui/Tabs";
import { Toast } from "~/components/ui/Toast";
import type { ClubTier } from "~/lib/api/types";
import type { ClubMemberRow, MemberTab } from "~/lib/app-api/types/clubs";
import { useClubMembers } from "../../hooks/useClubPeopleLists";
import { useMemberActions } from "../../hooks/useMemberActions";
import { type ClubMemberAction, memberTabs, onPaidTier } from "../../logic/people";
import type { ClubPeopleContext } from "../../server/people";
import { ChangeTierSheet } from "./ChangeTierSheet";
import { ClubBansEntry, ClubRequestsEntry } from "./ClubPeopleEntries";
import { menuButtonId } from "./ClubMemberMenu";
import { ClubMemberRowView } from "./ClubMemberRowView";
import { RemoveMemberDialog } from "./RemoveMemberDialog";

/**
 * Puts focus back on the row's ⋯ button once its action is done. The busy label takes that button's
 * place while the action runs, so by the time the menu or the dialog hands focus back the element it
 * remembered has gone and focus falls to the page. A removed row has no button left: its toast is
 * announced instead.
 */
function focusRowMenu(userId: string) {
  requestAnimationFrame(() => document.getElementById(menuButtonId(userId))?.focus());
}

const TAB_LABELS: Record<MemberTab, string> = { all: "All", mutual: "Mutual", "no-tier": "No-Tier" };

const EMPTY: Record<MemberTab | "search", { icon: "users" | "user-group" | "ticket" | "magnifying-glass"; title: string }> = {
  all: { icon: "users", title: "No members yet" },
  mutual: { icon: "user-group", title: "No mutual friends" },
  "no-tier": { icon: "ticket", title: "No members without a tier" },
  search: { icon: "magnifying-glass", title: "No results" },
};

/**
 * The club members screen (`ClubMembersListView.swift`): the search box, the All / Mutual / No-Tier
 * tabs, the entry rows into the join requests and the banned list, and a row per person with
 * everything this viewer may do to them.
 *
 * Each list is its own query, so switching tabs or clearing a search keeps what was already loaded —
 * which is what iOS gets from four arrays in one view model. Only an admin reads the requests and the
 * bans, and only to draw the entry rows.
 */
export function ClubMembers({ context, tiers }: { context: ClubPeopleContext; tiers: ClubTier[] }) {
  const { clubId, viewer, askToJoin, hasTiers, isParticipating } = context;
  const tabs = memberTabs({ hasTiers, isAdmin: viewer.isAdmin });

  const [tab, setTab] = useState<MemberTab>("all");
  const [query, setQuery] = useState("");
  const [removing, setRemoving] = useState<ClubMemberRow | null>(null);
  const [tierFor, setTierFor] = useState<ClubMemberRow | null>(null);

  const list = useClubMembers(clubId, tab, query);
  const actions = useMemberActions(clubId);

  const searching = query.length > 0;
  const empty = searching ? EMPTY.search : EMPTY[tab];
  const rowContext = {
    viewerId: viewer.id,
    isAdmin: viewer.isAdmin,
    isOwner: viewer.isOwner,
    isParticipating,
    hasTiers,
  };

  function onAction(row: ClubMemberRow, action: ClubMemberAction) {
    if (action === "changeTier") return setTierFor(row);
    if (action === "remove") return setRemoving(row);
    const write = action === "makeAdmin" ? actions.makeAdmin : actions.removeAdmin;
    void write(row).then(() => focusRowMenu(row.id));
  }

  return (
    <div className="space-y-4">
      <SearchField label="Search the members" placeholder="Search members" onQueryChange={setQuery} />

      {/* Searching replaces the tabs with the results, as iOS hides them (`:50-113`). */}
      {!searching && (
        <Tabs
          items={tabs.map((id) => ({ id, label: TAB_LABELS[id] }))}
          value={tab}
          onChange={setTab}
          label="Which members to show"
        />
      )}

      {viewer.isAdmin && askToJoin && <ClubRequestsEntry clubId={clubId} />}
      {viewer.isAdmin && <ClubBansEntry clubId={clubId} />}

      <PeopleList list={list} emptyIcon={empty.icon} emptyTitle={empty.title} failedTitle="Couldn't load the members">
        {list.items.map((row) => (
          <li key={row.id}>
            <ClubMemberRowView
              row={row}
              context={rowContext}
              tiers={tiers}
              busyLabel={actions.busy?.id === row.id ? actions.busy.label : null}
              onAction={(action) => onAction(row, action)}
            />
          </li>
        ))}
      </PeopleList>

      {removing && (
        <RemoveMemberDialog
          row={removing}
          paid={onPaidTier(removing, tiers)}
          onConfirm={(ban) => {
            const row = removing;
            setRemoving(null);
            void actions.remove(row, ban, onPaidTier(row, tiers));
          }}
          onCancel={() => setRemoving(null)}
        />
      )}

      {tierFor && (
        <ChangeTierSheet
          row={tierFor}
          tiers={tiers}
          saving={actions.busy?.id === tierFor.id}
          failure={actions.notice?.tone === "error" ? actions.notice.message : null}
          onSave={(tier) => {
            const row = tierFor;
            void actions.assignTier(row, tier).then((saved) => {
              if (!saved) return;
              setTierFor(null);
              focusRowMenu(row.id);
            });
          }}
          onClose={() => setTierFor(null)}
        />
      )}

      {/* A refusal inside the tier sheet is shown there; everything else is a toast. */}
      {actions.notice && !tierFor && (
        <Toast message={actions.notice.message} tone={actions.notice.tone} onDone={actions.dismissNotice} />
      )}
    </div>
  );
}
