"use client";

import Image from "next/image";
import { DESTINATIONS, navLabel } from "./nav";
import { NavBadge } from "./NavBadge";
import { useShellCounts } from "./ShellCounts";
import { TopBar, TopBarLink } from "./TopBar";

/**
 * Home's top bar (iOS CustomNavBar): the logo where the city button goes (2.2), then Search and
 * the bell on phones; from 768 px both are in the side nav. Filters come with 2.3.
 */
export function HomeTopBar() {
  const { unreadNotifications } = useShellCounts();
  const { search, notifications } = DESTINATIONS;
  return (
    <TopBar
      leading={
        <>
          <Image src="/togeda-logo.png" alt="" width={32} height={32} className="ml-2 h-8 w-8 rounded-full md:hidden" />
          {/* Phones show the logo instead, as iOS shows the city; the heading stays for screen readers. */}
          <h1 className="sr-only md:not-sr-only md:px-1 md:text-base md:font-semibold md:text-fg">Home</h1>
        </>
      }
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
