"use client";

import type { ReactNode } from "react";
import { DESTINATIONS, navLabel } from "./nav";
import { NavBadge } from "./NavBadge";
import { useShellCounts } from "./ShellCounts";
import { TopBar, TopBarLink } from "./TopBar";

/**
 * Home's top bar (iOS CustomNavBar): the city button, then Search and the bell on phones; from
 * 768 px both are in the side nav. Filters come with 2.3.
 *
 * `leading` is the city button (ticket 2.2), which the page passes in because `components/layout`
 * may not import a feature (ARCHITECTURE §3). It is the page's `h1`.
 */
export function HomeTopBar({ leading }: { leading: ReactNode }) {
  const { unreadNotifications } = useShellCounts();
  const { search, notifications } = DESTINATIONS;
  return (
    <TopBar
      leading={leading}
      actions={
        <>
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
