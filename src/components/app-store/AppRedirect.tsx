"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { appLink, appTarget } from "~/lib/links/app-link";
import { StoreModal } from "./StoreModal";
import { platformOf } from "./store-links";

// Once per page load: coming back to the page (Back, a recovered error) never tries again.
let tried = false;

/**
 * On a share link (`/in-app/…`, rendered in place), tries the installed app once on mount. The
 * event and club pages mount it; on their path URLs (`/event/<id>`, in-site navigation, payment
 * returns) it does nothing.
 *
 * iOS: fires the togedaapp:// link. Universal Links open links from outside the browser at OS
 * level, so the page only loads here without the app or inside an in-app browser.
 *
 * Android: fires the intent with `S.browser_fallback_url` pointing back to this page plus
 * `?store=1`. With the app installed the intent opens it; without it, Chrome comes back here
 * instead of opening Google Play, and the StoreModal lets the visitor pick a store or stay.
 *
 * Desktop: nothing.
 */
export default function AppRedirect() {
  const router = useRouter();
  const [storeType, setStoreType] = useState<"event" | "club" | null>(null);

  useEffect(() => {
    if (tried) return;
    tried = true;
    const target = appTarget(window.location.pathname, window.location.search);
    if (!target) return;

    // Back from a failed Android intent (app not installed): ask with the StoreModal instead of
    // redirecting again, and drop the flag so a reload doesn't loop or show it again.
    const params = new URLSearchParams(window.location.search);
    if (params.get("store") === "1") {
      setStoreType(target.kind === "event" ? "event" : "club");
      params.delete("store");
      const query = params.toString();
      // Through the router, so its own copy of the address loses the flag too.
      router.replace(window.location.pathname + (query ? `?${query}` : ""), { scroll: false });
      return;
    }

    const platform = platformOf(navigator.userAgent);
    if (platform === "ios") {
      window.location.href = appLink(target, "ios");
    } else if (platform === "android") {
      const back = new URL(window.location.href);
      back.searchParams.set("store", "1");
      window.location.href = appLink(target, "android", back.toString());
    }
  }, [router]);

  if (!storeType) return null;
  return <StoreModal type={storeType} onClose={() => setStoreType(null)} />;
}
