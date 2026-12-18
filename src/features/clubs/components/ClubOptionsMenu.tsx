"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ICON_BUTTON } from "~/components/layout/BackButton";
import { Icon } from "~/components/ui/Icon";
import { Menu, type MenuItem } from "~/components/ui/Menu";
import { ReportSheet } from "~/features/reports/components/ReportSheet";
import { menuRows } from "~/features/reports/logic/report";
import { clubStatusQuery } from "~/lib/query/clubs";
import { useSession } from "~/lib/session/SessionProvider";

/**
 * The ⋯ at the end of a club's top bar (iOS `ClubView.swift:417-431`): Report, and nothing else a
 * member can do from here — a club cannot be hidden, and the owner's rows are a later ticket's.
 */
export function ClubOptionsMenu({ clubId }: { clubId: string }) {
  const signedIn = useSession().status === "signedIn";
  const status = useQuery({ ...clubStatusQuery(clubId), enabled: signedIn });
  const [reporting, setReporting] = useState(false);

  // A status read still running keeps the menu away; one that failed still offers Report, which
  // needs nothing from it (the same rule as the event's menu).
  const viewer = status.data;
  const rows = viewer ? menuRows("club", { isOwner: viewer.isOwner }) : { report: signedIn && status.isError };

  const items: readonly MenuItem[] = rows.report
    ? [{ label: "Report", icon: "flag", onSelect: () => setReporting(true) } as const]
    : [];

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
      {/* Outside the condition above: a session that ends mid-report keeps the sheet on screen. */}
      {reporting && <ReportSheet kind="club" id={clubId} onClose={() => setReporting(false)} />}
    </>
  );
}
