"use client";

import { useState } from "react";
import { Avatar } from "~/components/ui/Avatar";
import { Button } from "~/components/ui/Button";
import { ConfirmDialog } from "~/components/ui/ConfirmDialog";
import { EmptyState } from "~/components/ui/EmptyState";
import { Skeleton } from "~/components/ui/Skeleton";
import { Toast } from "~/components/ui/Toast";
import { usersApi } from "~/lib/app-api/users";
import type { BlockedUser } from "~/lib/app-api/types/users";
import { useBlockedUsers } from "../hooks/useBlockedUsers";

function Rows({ count }: { count: number }) {
  return (
    <ul className="space-y-3" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="flex items-center gap-3">
          <Skeleton className="h-12.5 w-12.5 rounded-full" />
          <Skeleton className="h-4 w-36" />
          <Skeleton className="ml-auto h-8 w-20 rounded-full" />
        </li>
      ))}
    </ul>
  );
}

/**
 * Blocked Users (iOS `BlockedUsersView.swift`): a paged list with an Unblock on each row.
 *
 * **Two deliberate differences from iOS.** iOS unblocks on a single tap with no confirmation; this
 * asks first, because the person set that block up on purpose and the target is 44 px on a phone.
 * And the row is not a link: iOS pushes the person's profile, but `/user/[userId]` does not exist on
 * the web until ticket 6.1, and a link to a 404 is worse than plain text.
 *
 * A removed row goes by id, as iOS removes it from its own array — not through `refreshPagedList`,
 * which would throw away every page after the first and the person's place in the list.
 */
export function BlockedUsersList() {
  const list = useBlockedUsers();
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
  const [asking, setAsking] = useState<BlockedUser | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const users = list.items.filter((user) => !removed.has(user.id));

  async function unblock(user: BlockedUser) {
    setAsking(null);
    setBusyId(user.id);
    setFailure(null);
    try {
      const res = await usersApi.unblockUser(user.id);
      if (res.ok) {
        setRemoved((set) => new Set(set).add(user.id));
      } else {
        setFailure(res.data.error ?? "Couldn't unblock them. Please try again.");
      }
    } catch {
      setFailure("Couldn't reach Togeda. Check your connection and try again.");
    } finally {
      setBusyId(null);
    }
  }

  if (!list.hasLoaded) return <Rows count={5} />;

  // iOS's own `catch` sets `.noResults`, so a failed load there reads as "No blocked users yet!".
  // A failure gets its own state here, with a way out of it.
  if (list.loadFailed) {
    return (
      <EmptyState
        icon="exclamation-circle"
        title="Couldn't load your blocked users"
        message="Check your connection and try again."
        action={
          <Button variant="secondary" onClick={() => void list.refresh()}>
            Try again
          </Button>
        }
      />
    );
  }

  if (users.length === 0) {
    return (
      <EmptyState
        icon="no-symbol"
        title="No blocked users yet!"
        message="Maybe everyone's just really nice... for now."
      />
    );
  }

  return (
    <>
      <ul className="space-y-1">
        {users.map((user) => {
          const name = `${user.firstName} ${user.lastName}`.trim();
          return (
            <li key={user.id} className="flex items-center gap-3 py-2">
              <Avatar src={user.photo} name={name} size={50} />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">{name}</span>
              <Button
                size="sm"
                variant="secondary"
                loading={busyId === user.id}
                loadingLabel="Unblocking…"
                // The visible word is iOS's, but fifteen buttons all called "Unblock" tell a
                // screen-reader user nothing; the name beside it goes into the accessible name.
                aria-label={`Unblock ${name}`}
                onClick={() => setAsking(user)}
              >
                Unblock
              </Button>
            </li>
          );
        })}
      </ul>

      {!list.lastPage && (
        <div className="pt-4">
          <Button
            variant="secondary"
            fullWidth
            loading={list.isLoadingPage}
            loadingLabel="Loading…"
            onClick={() => void list.loadNextPage()}
          >
            {list.pageLoadFailed ? "Try again" : "Load more"}
          </Button>
        </div>
      )}

      <div aria-live="polite">{failure && <Toast message={failure} tone="error" onDone={() => setFailure(null)} />}</div>

      {asking && (
        <ConfirmDialog
          title={`Unblock ${asking.firstName}?`}
          message="They'll be able to find your profile and message you again."
          confirmLabel="Unblock"
          cancelLabel="Cancel"
          destructive
          onConfirm={() => void unblock(asking)}
          onCancel={() => setAsking(null)}
        />
      )}
    </>
  );
}
