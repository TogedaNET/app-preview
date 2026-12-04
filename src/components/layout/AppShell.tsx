"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { BottomTabBar } from "./BottomTabBar";
import { GetTheAppBanner } from "./GetTheAppBanner";
import { isTabBarHidden } from "./nav";
import { SideNav } from "./SideNav";
import { SignedOutBar } from "./SignedOutBar";

const SKIP_LINK =
  "sr-only rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-on-primary focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:outline-none focus:ring-2 focus:ring-focus";

/**
 * The frame of every (main) page (ARCHITECTURE §8).
 * - Signed in: the tab bar below 768 px (not in a chat room), the rail at 768–1023 px, the
 *   sidebar from 1024 px.
 * - Signed out: the welcome page at `/` alone; elsewhere a slim bar instead of the navigation.
 * - The Get-the-app banner on phones, unless closed in the last 30 days (`bannerHidden`).
 * It sets `--tab-bar-height`, so a page's own fixed bottom bar can sit above the tab bar.
 */
export function AppShell({
  signedIn,
  bannerHidden,
  signIn,
  children,
}: {
  /**
   * From the server session, like the page's own choice (welcome or Home): every sign-in and
   * sign-out refreshes the server render, so the frame and the page switch together.
   */
  signedIn: boolean;
  bannerHidden: boolean;
  /** The Log in button for signed-out visitors (features/auth; components/ can't import it). */
  signIn: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();

  if (!signedIn) {
    // The welcome page has its own sign-in and store buttons, and fills the screen like iOS's intro.
    if (pathname === "/") return <div className="[--tab-bar-height:0px]">{children}</div>;
    return (
      <div className="min-h-dvh bg-canvas pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] text-fg [--tab-bar-height:0px]">
        <a href="#main" className={SKIP_LINK}>
          Skip to content
        </a>
        {!bannerHidden && <GetTheAppBanner />}
        <SignedOutBar signIn={signIn} />
        <main id="main" tabIndex={-1} className="focus:outline-none">
          {children}
        </main>
      </div>
    );
  }

  const tabBar = !isTabBarHidden(pathname);
  return (
    <div
      className={`min-h-dvh bg-canvas text-fg ${
        tabBar
          ? "[--tab-bar-height:calc(49px+env(safe-area-inset-bottom))] md:[--tab-bar-height:0px]"
          : "[--tab-bar-height:0px]"
      }`}
    >
      <a href="#main" className={SKIP_LINK}>
        Skip to content
      </a>
      <SideNav />
      <div className="pr-[env(safe-area-inset-right)] md:pl-[calc(4.5rem+env(safe-area-inset-left))] lg:pl-[calc(15.25rem+env(safe-area-inset-left))]">
        {!bannerHidden && <GetTheAppBanner />}
        <main id="main" tabIndex={-1} className="pb-(--tab-bar-height) focus:outline-none">
          {children}
        </main>
      </div>
      {tabBar && <BottomTabBar />}
    </div>
  );
}
