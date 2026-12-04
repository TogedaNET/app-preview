"use client";

import Link from "next/link";
import { Menu } from "~/components/ui/Menu";
import { CREATE_ITEMS, DESTINATIONS, type Destination, navLabel, TAB_BAR } from "./nav";
import { CreateIcon, NavIcon } from "./NavIcon";
import { useNavItem } from "./useNavItem";

const CELL =
  "flex h-full w-full items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus";

/**
 * The phone tab bar (iOS MainTabView), below 768 px: icons only, 49 px plus the home-indicator
 * inset, glass with a hairline top.
 */
export function BottomTabBar() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-canvas/90 pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] backdrop-blur-md md:hidden"
    >
      <ul className="flex h-[49px] px-1">
        {TAB_BAR.map((slot) => (
          <li key={slot} className="flex-1">
            {slot === "create" ? <CreateTab /> : <Tab destination={DESTINATIONS[slot]} />}
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Tab({ destination }: { destination: Destination }) {
  const { active, count, onClick } = useNavItem(destination);
  return (
    <Link
      href={destination.href}
      aria-label={navLabel(destination.label, count)}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={`${CELL} ${active ? "text-fg" : "text-fg-muted"}`}
    >
      <NavIcon destination={destination} active={active} count={count} />
    </Link>
  );
}

/** + never becomes the selected tab: it opens the Create menu above it (MainTabView.swift:71-77). */
function CreateTab() {
  return (
    <Menu
      items={CREATE_ITEMS}
      side="top"
      align="center"
      className="h-full"
      trigger={(props) => (
        <button {...props} aria-label="Create" className={`${CELL} text-fg-muted aria-expanded:text-fg`}>
          <CreateIcon />
        </button>
      )}
    />
  );
}
