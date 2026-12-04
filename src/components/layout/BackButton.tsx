"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Icon } from "~/components/ui/Icon";

// How many in-site pages this tab can go back through. A page opened from a link (or reloaded)
// starts at 0, so Back goes to its parent page instead of leaving the site. A browser Back or
// Forward counts as a step back: when unsure, Back stays on the site.
let depth = 0;
// The page a Back or Forward landed on. A pop that stays on the page (a #fragment, a query-only
// entry) leaves it equal to the current page, so the next push isn't mistaken for a step back.
let poppedTo: string | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    poppedTo = window.location.pathname;
  });
}

/** Counts the in-site navigations; mounted once, in the root layout. */
export function NavigationTracker() {
  const pathname = usePathname();
  // Compared, not a first-run flag: Strict Mode runs the effect twice on mount in development.
  const last = useRef(pathname);
  useEffect(() => {
    if (last.current === pathname) return;
    last.current = pathname;
    depth = poppedTo === pathname ? Math.max(0, depth - 1) : depth + 1;
    poppedTo = null;
  }, [pathname]);
  return null;
}

export const ICON_BUTTON =
  "relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg transition-colors hover:bg-fill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";

/** History back after an in-site navigation, else `fallbackHref`. */
export function useBack(fallbackHref: string): () => void {
  const router = useRouter();
  return () => (depth > 0 ? router.back() : router.push(fallbackHref));
}

/**
 * Back (a chevron) or Close (an ×, for focus routes): history back after an in-site navigation,
 * else `fallbackHref` (ARCHITECTURE §8).
 */
export function BackButton({ fallbackHref, variant = "back" }: { fallbackHref: string; variant?: "back" | "close" }) {
  const back = useBack(fallbackHref);
  return (
    <button
      type="button"
      aria-label={variant === "close" ? "Close" : "Back"}
      onClick={back}
      className={ICON_BUTTON}
    >
      <Icon name={variant === "close" ? "x-mark" : "chevron-left"} className="h-6 w-6" strokeWidth={2} />
    </button>
  );
}
