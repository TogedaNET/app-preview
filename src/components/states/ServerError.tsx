"use client";

import { useEffect, useRef } from "react";
import { Button } from "~/components/ui/Button";
import { Spinner } from "~/components/ui/Spinner";
import { type LastRetry, nextRetryDelay } from "./retry";
import { StateScreen } from "./StateScreen";

// Each failed try shows a fresh screen (the error boundary mounts it again), so what must outlive
// one lives here: the last try, when the next is due, and whether the keyboard was on the button.
let lastRetry: LastRetry | null = null;
let due: { page: string; at: number } | null = null;
let buttonFocused = false;

/**
 * Offline, a try can only fail, and Next would then load the address in full: the browser's own
 * "no connection" page would replace the app. iOS's offline cover outranks this one, so it waits.
 */
const canTry = () => navigator.onLine;

/**
 * "We hit a snag" (iOS InternalServerErrorView). With `auto`, it tries again by itself 5 s after it
 * appears, then 10 s after each try, and at once when the tab is shown or the connection comes back;
 * never while the tab is hidden or offline. Try Again Now tries at once and starts the delay over.
 * `onRetry` renders the page again; success replaces this screen.
 */
export function ServerError({ onRetry, retrying, auto }: { onRetry: () => void; retrying: boolean; auto: boolean }) {
  const retryRef = useRef(onRetry);
  retryRef.current = onRetry;
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (buttonFocused) button.current?.focus();
  }, []);

  useEffect(() => {
    if (!auto || retrying) return;
    const page = window.location.pathname;
    const now = Date.now();
    // Kept when this screen mounts again mid-wait; set afresh after a try, or once it has passed.
    if (due?.page !== page || due.at < now - 1_000) due = { page, at: now + nextRetryDelay(now, page, lastRetry) };
    const retry = () => {
      if (!canTry() || document.visibilityState === "hidden") return;
      due = null;
      lastRetry = { at: Date.now(), manual: false, page };
      retryRef.current();
    };
    const timer = setTimeout(retry, Math.max(0, due.at - now));
    const onShown = () => {
      if (document.visibilityState === "visible") retry();
    };
    document.addEventListener("visibilitychange", onShown);
    window.addEventListener("online", retry);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onShown);
      window.removeEventListener("online", retry);
    };
  }, [auto, retrying]);

  return (
    <StateScreen
      icon="wrench-screwdriver"
      title="We hit a snag"
      message={"Our servers are taking a quick break.\nWe’ll reconnect automatically, but you can try again anytime."}
      action={
        <>
          {/* Never disabled, and focused again on the next screen, so the keyboard stays on it. */}
          <Button
            ref={button}
            size="lg"
            fullWidth
            aria-disabled={retrying || undefined}
            onFocus={() => {
              buttonFocused = true;
            }}
            onBlur={(e) => {
              if (e.relatedTarget) buttonFocused = false;
            }}
            onClick={() => {
              if (retrying || !canTry()) return;
              due = null;
              lastRetry = { at: Date.now(), manual: true, page: window.location.pathname };
              onRetry();
            }}
          >
            {retrying && <Spinner />}
            Try Again Now
          </Button>
          <p role="status" className="sr-only">
            {retrying ? "Trying again…" : ""}
          </p>
        </>
      }
    />
  );
}
