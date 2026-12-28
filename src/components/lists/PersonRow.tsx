"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { Avatar, type AvatarSize } from "~/components/ui/Avatar";
import { RoleSeal, sealRole } from "~/components/ui/RoleSeal";
import { Spinner } from "~/components/ui/Spinner";

/**
 * One person in a list (iOS's `UserTab` and the rows of `FriendsListView`, `UserWaitingListView`,
 * `BlockedUsersView`): photo, name, the seal their user role earns, an optional line under the name
 * and an optional slot on the right for a menu or buttons.
 *
 * `busy` is iOS's dimmed row with a spinner and "Removing…" / "Refunding…"
 * (`UsersListView.swift:573-589`): the identity stops being a link, the trailing slot is replaced,
 * and the colour drains out of the photo.
 *
 * Replacing that slot is what makes focus need handling. `Menu` hands focus back to its ⋯ button
 * before the action it chose runs (ticket 1.7), but the busy label has taken that button's place by
 * the time the action finishes, so focus falls to the page and a keyboard user loses the list. The
 * row therefore remembers that focus was inside the slot and puts it back once the action is done —
 * ticket 4.2 found this on the club members screen and fixed it there by id; here it holds for every
 * list that has a busy state. That screen keeps its own `focusRowMenu` as well, because the tier
 * sheet returns focus from outside the row, where this cannot see it. The wrapper is `display: contents`, so it owns no layout box and the
 * trailing content stays a flex child of the row exactly as before.
 */
export function PersonRow({
  name,
  photo,
  userRole,
  href,
  size = 60,
  meta,
  trailing,
  busy,
}: {
  name: string;
  photo?: string | null;
  /** From `MiniUser.userRole`; only AMBASSADOR and PARTNER draw a seal. */
  userRole?: string;
  /** The person's page. Without one the identity is plain text (iOS's waiting-list rows link too). */
  href?: string;
  size?: AvatarSize;
  /** The status line under the name: badges, ticket pills, an expiry. */
  meta?: ReactNode;
  /** The ⋯ menu or the row's buttons. */
  trailing?: ReactNode;
  /** An action is running on this row: its label is shown in place of `trailing`. */
  busy?: string | null;
}) {
  const slotRef = useRef<HTMLSpanElement>(null);
  /** Focus was inside the trailing slot when the action started, so the row owes it back. */
  const owesFocus = useRef(false);

  useEffect(() => {
    if (busy) return;
    if (!owesFocus.current) return;
    owesFocus.current = false;
    // Only when focus actually fell to the page. Someone who moved on meanwhile keeps their place,
    // and a row whose action removed it from the list has unmounted before this ever runs.
    if (document.activeElement !== document.body) return;
    slotRef.current?.querySelector<HTMLElement>('button, [href], [tabindex]:not([tabindex="-1"])')?.focus();
  }, [busy]);

  const seal = userRole ? sealRole(userRole) : null;
  const identity = (
    <>
      <Avatar src={photo} name={name} size={size} decorative className={busy ? "opacity-40 grayscale" : ""} />
      <span className="flex min-w-0 flex-col gap-1">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-sm font-semibold text-fg">{name}</span>
          {seal && <RoleSeal role={seal} size="sm" />}
        </span>
        {meta}
      </span>
    </>
  );

  return (
    <div className={`flex items-center gap-3 py-2 ${busy ? "opacity-40" : ""}`}>
      {href && !busy ? (
        <Link
          href={href}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-xl transition-colors hover:bg-glass focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          {identity}
        </Link>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3">{identity}</div>
      )}

      <span ref={slotRef} className="contents" onFocus={() => (owesFocus.current = !busy)}>
        {busy ? (
          <span className="flex shrink-0 items-center gap-2 pr-1 text-xs font-semibold text-fg-muted">
            <Spinner className="h-4 w-4" />
            {busy}
          </span>
        ) : (
          trailing
        )}
      </span>
    </div>
  );
}
