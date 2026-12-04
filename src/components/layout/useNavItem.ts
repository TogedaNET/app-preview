"use client";

import { usePathname } from "next/navigation";
import type { MouseEvent } from "react";
import { type Destination, isActive, scrollsToTopOnReselect } from "./nav";
import { useShellCounts } from "./ShellCounts";

/**
 * What a navigation item needs: whether it's active, its unread count, and its click, which
 * re-selects instead of navigating when the item's own page is open (iOS: Home and Chats scroll
 * to the top; the others do nothing).
 */
export function useNavItem(destination: Destination) {
  const pathname = usePathname();
  const counts = useShellCounts();
  const active = isActive(pathname, destination.href);
  const count =
    destination.badge === "messages"
      ? counts.unreadMessages
      : destination.badge === "notifications"
        ? counts.unreadNotifications
        : 0;

  function onClick(e: MouseEvent<HTMLAnchorElement>) {
    // A page below it (/settings/wallet) still goes up to the item's own page; a new-tab click goes through.
    if (pathname !== destination.href || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (!scrollsToTopOnReselect(destination.id)) return;
    const instant = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: instant ? "auto" : "smooth" });
  }

  return { active, count, onClick };
}
