"use client";

import { type ReactNode, useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Offline } from "./Offline";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/**
 * While the browser is offline, `Offline` covers the whole screen (iOS ContentView's noInternet
 * cover, which outranks the server-error one), above every sheet, dialog and toast, and everything
 * else in the page can't be reached. The server render assumes online, so nothing flashes.
 */
export function OfflineGate({ children }: { children: ReactNode }) {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  const cover = useRef<HTMLDivElement>(null);

  // The page and the dialogs portalled next to it become inert; only what this made inert is
  // given back, so a sheet that was already suspended stays so.
  useEffect(() => {
    if (online) return;
    const made = [...document.body.children].filter((el) => el !== cover.current && !el.hasAttribute("inert"));
    for (const el of made) el.setAttribute("inert", "");
    return () => {
      for (const el of made) el.removeAttribute("inert");
    };
  }, [online]);

  return (
    <>
      {children}
      {!online &&
        createPortal(
          <div ref={cover} role="alert" className="fixed inset-0 z-10001 flex items-center justify-center overflow-y-auto bg-canvas text-fg">
            <Offline />
          </div>,
          document.body,
        )}
    </>
  );
}
