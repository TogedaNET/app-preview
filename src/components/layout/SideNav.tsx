"use client";

import Image from "next/image";
import Link from "next/link";
import { Menu } from "~/components/ui/Menu";
import { CREATE_ITEMS, DESTINATIONS, type Destination, navLabel, SIDE_NAV } from "./nav";
import { CreateIcon, NavIcon } from "./NavIcon";
import { useNavItem } from "./useNavItem";

const ITEM =
  "flex h-12 w-full items-center justify-center gap-4 rounded-xl px-3 text-[15px] transition-colors hover:bg-fill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus lg:justify-start";

/**
 * The navigation from 768 px: a 72 px icon rail that widens into the 244 px labelled sidebar
 * at 1024 px (ARCHITECTURE §8). Settings sits apart at the bottom.
 */
export function SideNav() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-y-0 left-0 z-40 hidden w-[calc(4.5rem+env(safe-area-inset-left))] flex-col border-r border-hairline bg-canvas pb-4 pl-[env(safe-area-inset-left)] pt-4 md:flex lg:w-[calc(15.25rem+env(safe-area-inset-left))]"
    >
      <Link
        href="/"
        aria-label="Togeda, home"
        className="mx-3 mb-6 flex h-12 items-center justify-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus lg:justify-start lg:px-3"
      >
        <Image src="/togeda-logo.png" alt="" width={32} height={32} className="h-8 w-8 rounded-full lg:hidden" />
        <Image src="/togeda-wordmark.png" alt="" width={75} height={28} className="hidden lg:block" />
      </Link>
      <ul className="flex flex-1 flex-col gap-1 px-3">
        {SIDE_NAV.map((slot) => (
          <li key={slot}>{slot === "create" ? <CreateItem /> : <Item destination={DESTINATIONS[slot]} />}</li>
        ))}
      </ul>
      <div className="px-3">
        <Item destination={DESTINATIONS.settings} />
      </div>
    </nav>
  );
}

function Item({ destination }: { destination: Destination }) {
  const { active, count, onClick } = useNavItem(destination);
  return (
    <Link
      href={destination.href}
      aria-label={navLabel(destination.label, count)}
      aria-current={active ? "page" : undefined}
      title={destination.label}
      onClick={onClick}
      className={`${ITEM} ${active ? "font-semibold text-fg" : "text-fg-muted hover:text-fg"}`}
    >
      <NavIcon destination={destination} active={active} count={count} />
      <span className="hidden lg:inline">{destination.label}</span>
    </Link>
  );
}

function CreateItem() {
  return (
    <Menu
      items={CREATE_ITEMS}
      side="right"
      align="start"
      trigger={(props) => (
        <button
          {...props}
          aria-label="Create"
          title="Create"
          className={`${ITEM} text-fg-muted hover:text-fg aria-expanded:bg-fill aria-expanded:text-fg`}
        >
          <CreateIcon />
          <span className="hidden lg:inline">Create</span>
        </button>
      )}
    />
  );
}
