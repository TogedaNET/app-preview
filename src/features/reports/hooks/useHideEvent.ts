"use client";

// Hiding an event from your own feed, and the Undo straight after (iOS `EventView.swift:621-631`
// and the `HiddenPageView` overlay at 292-303).
//
// The cover is client state, exactly as iOS's `@State hideEvent` is: a reload shows the event
// again, because the backend has no way to say an event is hidden (SPEC finding F1).

import { useCallback, useState } from "react";
import { failureMessage } from "~/lib/app-api/errors";
import { eventsApi } from "~/lib/app-api/events";

const HIDE_FAILED = "Couldn't hide this event. Please try again.";
const UNDO_FAILED = "Couldn't unhide this event. Please try again.";

export function useHideEvent(eventId: string) {
  const [hidden, setHidden] = useState(false);
  const [pending, setPending] = useState<"hide" | "undo" | null>(null);
  /** While the cover is up it belongs inside it; before that, to a toast on the page. */
  const [error, setError] = useState<string | null>(null);

  const send = useCallback(
    async (hide: boolean) => {
      setPending(hide ? "hide" : "undo");
      setError(null);
      const fallback = hide ? HIDE_FAILED : UNDO_FAILED;
      try {
        const res = await eventsApi.hideEvent(eventId, hide);
        // Only a true answer moves the cover, as iOS does; a false one is a failure the person sees,
        // where iOS silently does nothing.
        if (res.ok && res.data.success) setHidden(hide);
        else setError(res.ok ? fallback : failureMessage(res, fallback));
      } catch {
        setError(fallback);
      } finally {
        setPending(null);
      }
    },
    [eventId],
  );

  return {
    hidden,
    pending,
    error,
    clearError: useCallback(() => setError(null), []),
    hide: useCallback(() => void send(true), [send]),
    undo: useCallback(() => void send(false), [send]),
  };
}
