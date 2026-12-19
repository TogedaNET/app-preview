"use client";

import type { ReactNode } from "react";
import { DESTINATIONS, navLabel } from "./nav";
import { NavBadge } from "./NavBadge";
import { useShellCounts } from "./ShellCounts";
import { TopBar, TopBarLink } from "./TopBar";

/**
 * Home's top bar (iOS CustomNavBar): the city button, the filter button, then Search and the bell
 * on phones; from 768 px the last two are in the side nav.
 *
 * `leading` is the city button (ticket 2.2) and `actions` the filter button (ticket 2.3). The page
 * passes both in because `components/layout` may not import a feature (ARCHITECTURE §3). `leading`
 * is the page's `h1`.
 */
export function HomeTopBar({ leading, actions }: { leading: ReactNode; actions?: ReactNode }) {
  const { unreadNotifications } = useShellCounts();
  const { search, notifications } = DESTINATIONS;
  return (
    <TopBar
      leading={leading}
      actions={
        <>
          {actions}
          <TopBarLink href={search.href} label={search.label} icon="magnifying-glass" className="md:hidden" />
          <TopBarLink
            href={notifications.href}
            label={navLabel(notifications.label, unreadNotifications)}
            icon="bell"
            className="md:hidden"
          >
            <NavBadge count={unreadNotifications} cap={99} />
          </TopBarLink>
        </>
      }
    />
  );
}
