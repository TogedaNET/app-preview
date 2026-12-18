"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ICON_BUTTON } from "~/components/layout/BackButton";
import { Icon } from "~/components/ui/Icon";
import { Menu, type MenuItem } from "~/components/ui/Menu";
import { Toast } from "~/components/ui/Toast";
import { HiddenEventCover } from "~/features/reports/components/HiddenEventCover";
import { ReportSheet } from "~/features/reports/components/ReportSheet";
import { useHideEvent } from "~/features/reports/hooks/useHideEvent";
import { menuRows } from "~/features/reports/logic/report";
import { eventStatusQuery } from "~/lib/query/events";
import { useSession } from "~/lib/session/SessionProvider";

/**
 * The ⋯ at the end of an event's top bar (iOS `EventView.swift:600-632`): Report, and Hide for
 * someone who is not going. The owner's own rows — Share, the chat, Edit and Delete — belong to
 * ticket 3.1, which extends this menu; the ADMINISTRATOR section is never on the web.
 *
 * A signed-out visitor gets no menu at all, so nothing dead is rendered and there is no sign-in
 * detour from a button that does not apply to them.
 */
export function EventOptionsMenu({ eventId }: { eventId: string }) {
  const signedIn = useSession().status === "signedIn";
  const status = useQuery({ ...eventStatusQuery(eventId), enabled: signedIn });
  const hiding = useHideEvent(eventId);
  const [reporting, setReporting] = useState(false);

  // Until the viewer's status lands nothing is known about ownership, so the menu stays away: a row
  // that appears and then vanishes is worse than one that arrives a moment late. A read that failed
  // is different from one still running: reporting needs nothing from it and is offered anyway,
  // while Hide, which turns on whether the viewer is going, waits for an answer.
  const viewer = status.data;
  const rows = viewer
    ? menuRows("event", { isOwner: viewer.event.isOwner, status: viewer.currentUserStatus })
    : { report: signedIn && status.isError, hide: false };

  const items: readonly MenuItem[] = [
    ...(rows.report ? [{ label: "Report", icon: "flag", onSelect: () => setReporting(true) } as const] : []),
    ...(rows.hide
      ? [{ label: "Hide", icon: "eye-slash", onSelect: hiding.hide, disabled: hiding.pending !== null } as const]
      : []),
  ];

  return (
    <>
      {items.length > 0 && (
        <Menu
          items={items}
          align="end"
          trigger={(props) => (
            <button {...props} aria-label="More" className={ICON_BUTTON}>
              <Icon name="ellipsis-horizontal" className="h-6 w-6" strokeWidth={2} />
            </button>
          )}
        />
      )}

      {/* The sheet and the cover sit outside the menu's own condition on purpose: a session that
          ends mid-report must not take a half-written report, or the cover over an event just
          hidden, off the screen without a word. */}
      {reporting && <ReportSheet kind="event" id={eventId} onClose={() => setReporting(false)} />}

      {hiding.hidden && (
        <HiddenEventCover onUndo={hiding.undo} undoing={hiding.pending === "undo"} error={hiding.error} />
      )}

      {/* A failed hide leaves the page as it was, so the failure is said over it. */}
      {!hiding.hidden && hiding.error && (
        <Toast message={hiding.error} tone="error" onDone={hiding.clearError} />
      )}
    </>
  );
}
