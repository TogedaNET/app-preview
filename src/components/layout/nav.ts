// The shell's destinations and its rules (ARCHITECTURE §8, iOS MainTabView and NavigationManager).
// Pure: no React, so the rules are tested on their own.
import type { IconName } from "~/components/ui/Icon";
import type { MenuItem } from "~/components/ui/Menu";

export type DestinationId = "home" | "search" | "map" | "chats" | "notifications" | "profile" | "settings";

export type Destination = {
  id: DestinationId;
  href: string;
  /** iOS's name for it; the side nav's label and every icon's accessible name. */
  label: string;
  /** The Profile item draws the person's avatar instead. */
  icon: IconName | "avatar";
  /** Which unread count it shows. */
  badge?: "messages" | "notifications";
};

export const DESTINATIONS: Record<DestinationId, Destination> = {
  home: { id: "home", href: "/", label: "Home", icon: "home" },
  search: { id: "search", href: "/search", label: "Search", icon: "magnifying-glass" },
  map: { id: "map", href: "/map", label: "Map", icon: "map" },
  chats: { id: "chats", href: "/messages", label: "Chats", icon: "chat-bubble-oval-left", badge: "messages" },
  notifications: { id: "notifications", href: "/notifications", label: "Notifications", icon: "bell", badge: "notifications" },
  profile: { id: "profile", href: "/profile", label: "Profile", icon: "avatar" },
  settings: { id: "settings", href: "/settings", label: "Settings", icon: "cog-6-tooth" },
};

/** "create" is the Create (+) menu's place in the list. */
export type NavSlot = DestinationId | "create";

/** The phone tab bar, in iOS's order (MainTabView.swift:25-57). */
export const TAB_BAR: readonly NavSlot[] = ["home", "map", "create", "chats", "profile"];

/** The rail and sidebar; Settings sits apart at the bottom (ARCHITECTURE §8). */
export const SIDE_NAV: readonly NavSlot[] = ["home", "search", "map", "chats", "notifications", "create", "profile"];

/** Where the Create (+) menu leads; the flows themselves come with 5.4 and 5.6. */
export const CREATE_EVENT_PATH = "/create/event";
export const CREATE_CLUB_PATH = "/create/club";

/** The Create (+) menu (CreateMenuPopup.swift:24-29). */
export const CREATE_ITEMS: readonly MenuItem[] = [
  { label: "Create Event", icon: "calendar", href: CREATE_EVENT_PATH },
  { label: "Create Club", icon: "user-group", href: CREATE_CLUB_PATH },
];

/** Home is active only on `/`; every other destination on its path and below. */
export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Re-selecting the active item scrolls to the top on Home and Chats; the others do nothing
 * (NavigationManager.swift:149-161).
 */
export function scrollsToTopOnReselect(id: DestinationId): boolean {
  return id === "home" || id === "chats";
}

const CHAT_LISTS = new Set(["archived", "new", "new-group"]);

/** The tab bar hides in a chat room, `/messages/<chatId>` (ARCHITECTURE §8). Focus routes have no shell. */
export function isTabBarHidden(pathname: string): boolean {
  const match = /^\/messages\/([^/]+)\/?$/.exec(pathname);
  return match !== null && !CHAT_LISTS.has(match[1] ?? "");
}

/**
 * A badge's text: nothing at 0; with `cap`, `+cap` above it (the bell: CustomNavBar.swift:70-101);
 * without, the number as it is (the Chats tab's `.badge`, MainTabView.swift:51).
 */
export function badgeLabel(count: number, cap?: number): string | null {
  if (!Number.isFinite(count) || count <= 0) return null;
  const whole = Math.floor(count);
  if (cap !== undefined && whole > cap) return `+${cap}`;
  return String(whole);
}

/** The item's accessible name, with its unread count when there is one. */
export function navLabel(label: string, count: number): string {
  return count > 0 ? `${label}, ${count} unread` : label;
}
