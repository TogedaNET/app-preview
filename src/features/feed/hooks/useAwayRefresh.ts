"use client";

import { useEffect, useRef } from "react";
import { shouldReloadAfterAway } from "../logic/away";

/**
 * SPEC rule 20: a tab left for more than ten minutes starts its feeds again from page 0 when the
 * person comes back (iOS `MainView.swift:293`, which does this to the events and clubs feeds only).
 */
export function useAwayRefresh(onReturn: () => void): void {
  const hiddenAt = useRef<number | null>(null);
  const handler = useRef(onReturn);
  handler.current = onReturn;

  useEffect(() => {
    function onVisibilityChange() {
      if (document.visibilityState === "hidden") {
        hiddenAt.current = Date.now();
        return;
      }
      const since = hiddenAt.current;
      hiddenAt.current = null;
      if (since !== null && shouldReloadAfterAway(Date.now() - since)) handler.current();
    }

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);
}
