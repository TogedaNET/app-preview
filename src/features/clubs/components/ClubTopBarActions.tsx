"use client";

import Link from "next/link";
import { useState } from "react";
import { StoreModal, useOpenInApp } from "~/components/app-store/StoreModal";
import { ICON_BUTTON } from "~/components/layout/BackButton";
import { CREATE_EVENT_PATH } from "~/components/layout/nav";
import { buttonClasses } from "~/components/ui/Button";
import { Icon } from "~/components/ui/Icon";
import { Menu, type MenuItem } from "~/components/ui/Menu";
import type { ClubPermissions } from "~/lib/api/types";
import { clubPath, shareUrl } from "~/lib/links/urls";
import { ShareSheet } from "~/features/sharing/components/ShareSheet";
import { ReportSheet } from "~/features/reports/components/ReportSheet";
import { menuRows } from "~/features/reports/logic/report";
import { useClubMembership } from "~/features/club-membership/components/ClubMembershipProvider";
import { useSession } from "~/lib/session/SessionProvider";
import { canCreateEvent, canEditClub, chatLabel, showsChat } from "../logic/rows";

/** The top bar's pill, the same one the event page uses. */
const PILL = `${buttonClasses({ variant: "secondary", size: "sm" })} border-hairline bg-glass backdrop-blur-md`;

/**
 * The club's own top-bar actions (iOS `ClubView.navbar`): Create event for a member the club lets
 * post, the chat, the owner's Edit, and the menu. The viewer's own standing comes from the page's
 * membership context, so a join changes these without a reload.
 *
 * Chat is Stage 7 on the web: both chat buttons keep iOS's labels and open the app instead.
 * `createChatForClub` is deliberately not called — it would create a real chat room the web has
 * nowhere to show, and a club's room is permanent.
 *
 * Report is ticket 2.5's, folded in when the stages combined. iOS's Togeda Admin section (Email
 * Admin Panel, Change Date, Delete) is staff-only and never ships to the web.
 */
export function ClubTopBarActions({
  clubId,
  permissions,
  hasChatRoom,
}: {
  clubId: string;
  /** Who may post events into the club; a club-level setting, so the server hands it over. */
  permissions: ClubPermissions;
  hasChatRoom: boolean;
}) {
  const { status, statusLoading } = useClubMembership();
  const signedIn = useSession().status === "signedIn";
  const { openInApp, showStore, closeStore } = useOpenInApp("club", clubId);
  const [sharing, setSharing] = useState(false);
  const [reporting, setReporting] = useState(false);

  const viewer = status && {
    currentUserStatus: status.currentUserStatus,
    currentUserRole: status.currentUserRole,
    isOwner: status.isOwner,
  };

  // Report (2.5), on `menuRows`: nobody reports their own club, and a signed-out visitor is left
  // with Share alone. A status still arriving keeps the row away; one that never arrives still
  // offers it, since reporting needs nothing from it.
  const rows = status ? menuRows("club", { isOwner: status.isOwner }) : { report: signedIn && !statusLoading };

  const items: readonly MenuItem[] = [
    { label: "Share via", icon: "share", onSelect: () => setSharing(true) },
    ...(rows.report ? [{ label: "Report", icon: "flag", onSelect: () => setReporting(true) } as const] : []),
  ];

  return (
    <>
      {canCreateEvent(permissions, viewer) && (
        <Link
          href={`${CREATE_EVENT_PATH}?club=${encodeURIComponent(clubId)}`}
          aria-label="Create an event in this club"
          className={ICON_BUTTON}
        >
          <Icon name="plus" className="h-5 w-5" strokeWidth={2.25} />
        </Link>
      )}

      {showsChat(viewer) && (
        <button type="button" onClick={openInApp} className={PILL}>
          {chatLabel(hasChatRoom)}
        </button>
      )}

      {canEditClub(viewer) && (
        <Link href={`${clubPath(clubId)}/edit`} aria-label="Edit club" className={ICON_BUTTON}>
          <Icon name="pencil" className="h-5 w-5" />
        </Link>
      )}

      <Menu
        items={items}
        align="end"
        trigger={(props) => (
          <button {...props} aria-label="Club menu" className={ICON_BUTTON}>
            <Icon name="ellipsis-horizontal" className="h-6 w-6" strokeWidth={2} />
          </button>
        )}
      />

      {sharing && <ShareSheet title="Share club" url={shareUrl("club", clubId)} onClose={() => setSharing(false)} />}
      {reporting && <ReportSheet kind="club" id={clubId} onClose={() => setReporting(false)} />}
      {showStore && <StoreModal type="club" variant="message" onClose={closeStore} />}
    </>
  );
}
