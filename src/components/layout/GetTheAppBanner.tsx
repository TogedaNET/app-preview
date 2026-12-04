"use client";

import Image from "next/image";
import { useState } from "react";
import { appBannerCookie } from "~/components/app-store/banner";
import { detectPlatform, StoreModal } from "~/components/app-store/StoreModal";
import { storeUrlFor } from "~/components/app-store/store-links";
import { Button } from "~/components/ui/Button";
import { Icon } from "~/components/ui/Icon";

/**
 * "Get the app" on phones only (never from 768 px, nor in the installed web app). Get opens the
 * store for this phone; Close hides it for 30 days through a cookie the layout reads, so the next
 * page renders without it.
 */
export function GetTheAppBanner() {
  const [closed, setClosed] = useState(false);
  const [showStores, setShowStores] = useState(false);
  if (closed) return null;

  function get() {
    const url = storeUrlFor(detectPlatform());
    if (url) window.location.assign(url);
    else setShowStores(true);
  }

  function close() {
    document.cookie = appBannerCookie(window.location.protocol === "https:");
    setClosed(true);
  }

  return (
    <aside
      aria-label="Get the app"
      className="flex items-center gap-2 border-b border-hairline bg-surface py-2 pr-3 pt-[max(0.5rem,env(safe-area-inset-top))] md:hidden standalone:hidden"
    >
      <button
        type="button"
        aria-label="Close"
        onClick={close}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg-muted transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        <Icon name="x-mark" className="h-4 w-4" strokeWidth={2} />
      </button>
      <Image src="/togeda-logo.png" alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-fg">Togeda</p>
        <p className="line-clamp-2 text-xs text-fg-muted">Download the free app for full access to all features.</p>
      </div>
      <Button size="md" onClick={get} className="px-5">
        Get
      </Button>
      {showStores && <StoreModal type="event" variant="explore" onClose={() => setShowStores(false)} />}
    </aside>
  );
}
