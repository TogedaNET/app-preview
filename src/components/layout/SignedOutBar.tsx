"use client";

import Image from "next/image";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { StoreModal } from "~/components/app-store/StoreModal";
import { Button } from "~/components/ui/Button";

/**
 * What a signed-out visitor gets instead of the navigation (decided 2026-12-04): the logo, Log in
 * (`signIn`, from features/auth) and, from 768 px, Get the app. It scrolls away, so a page's own
 * sticky top bar stays the only one.
 */
export function SignedOutBar({ signIn }: { signIn: ReactNode }) {
  const [showStores, setShowStores] = useState(false);
  return (
    <header className="flex min-h-14 items-center gap-3 border-b border-hairline px-4 pt-[env(safe-area-inset-top)] md:px-6">
      <Link
        href="/"
        aria-label="Togeda, home"
        className="flex items-center gap-2 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        <Image src="/togeda-logo.png" alt="" width={32} height={32} className="h-8 w-8 rounded-full" />
        <Image src="/togeda-wordmark.png" alt="" width={64} height={24} />
      </Link>
      <div className="ml-auto flex items-center gap-2">
        <span className="hidden md:block">
          <Button variant="secondary" onClick={() => setShowStores(true)}>
            Get the app
          </Button>
        </span>
        {signIn}
      </div>
      {showStores && <StoreModal type="event" variant="explore" onClose={() => setShowStores(false)} />}
    </header>
  );
}
