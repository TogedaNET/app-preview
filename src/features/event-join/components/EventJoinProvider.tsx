"use client";

import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { eventsApi } from "~/lib/app-api/events";
import type { EventViewer } from "~/lib/app-api/types/events";
import { type ArrivalResult, arrivalMessage } from "../logic/arrival";
import { type EventPageButton, type JoinPage, eventPageButton, outcomeAfter, removedMessage } from "../logic/rules";
import AuthModal from "~/features/auth/components/AuthModal";
import { useAuth } from "~/lib/session/AuthContext";
import { ContactOrganizerModal, StoreModal, useOpenInApp } from "~/components/app-store/StoreModal";
import { Toast } from "~/components/ui/Toast";
import { EventJoinSheet } from "./EventJoinSheet";
import { EventWelcomeSheet } from "./EventWelcomeSheet";
import { type Prepared, fetchEvent, prepareJoin, refreshAfterPayment } from "../hooks/prepare";

/**
 * What the event page asked for in its URL: back from a Stripe redirect (a ticket or flat payment, or
 * a tier), or back from one that failed (its seats go back at once).
 */
export type EventTrigger =
  | { kind: "return" }
  | { kind: "tierReturn" }
  | { kind: "failedReturn"; paymentIntentId: string }
  | null;

type EventJoinValue = {
  /** The event as this viewer sees it (the public copy until it has loaded, and while signed out). */
  event: EventViewer;
  button: EventPageButton;
  /** Signed in and the viewer's own copy hasn't loaded yet: the button waits. */
  loading: boolean;
  /** The sheet's data is loading (iOS prepare): the button spins and ignores more presses. */
  preparing: boolean;
  checkingArrival: boolean;
  /** The removed caption above the Removed tile. */
  removedCaption: string | null;
  open: () => void;
  confirmArrival: () => void;
};

const EventJoinContext = createContext<EventJoinValue | null>(null);

export function useEventJoin(): EventJoinValue {
  const value = useContext(EventJoinContext);
  if (!value) throw new Error("useEventJoin must be used inside EventJoinProvider");
  return value;
}

/** A sign-in saved in this browser that AuthProvider is about to restore. */
function hasSavedToken(): boolean {
  try {
    return Boolean(localStorage.getItem("togeda_token"));
  } catch {
    return false;
  }
}

/** Where the browser is (iOS ArrivalCheck), then the 50 m check on the server. */
async function checkArrival(token: string, postId: string): Promise<ArrivalResult> {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) return { kind: "noLocation" };
  const position = await new Promise<GeolocationPosition | "denied" | null>((resolve) => {
    navigator.geolocation.getCurrentPosition(
      resolve,
      (err) => resolve(err.code === err.PERMISSION_DENIED ? "denied" : null),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  });
  if (position === "denied") return { kind: "noPermission" };
  if (!position) return { kind: "noLocation" };
  try {
    const res = await eventsApi.confirmArrival(token, {
      postId,
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    });
    if (!res.ok) return { kind: "failed" };
    if (res.data.result === "tooFar") return { kind: "tooFar", meters: res.data.meters ?? 0 };
    return res.data.success ? { kind: "confirmed" } : { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}

/**
 * One owner for the event page's join state: one viewer fetch, one sheet, one welcome. The page's
 * button and the mobile bar both read it.
 */
export function EventJoinProvider({
  event: publicEvent,
  ownerName,
  trigger,
  children,
}: {
  /** The event as anyone sees it, from the server render. */
  event: EventViewer;
  ownerName: string;
  trigger: EventTrigger;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { token, isAuthenticated, logout: authLogout } = useAuth();
  const postId = publicEvent.id;
  // AuthProvider makes a new logout on each of its renders; effects read the latest through a ref.
  const logoutRef = useRef(authLogout);
  logoutRef.current = authLogout;
  const logout = useCallback(() => logoutRef.current(), []);

  const [viewer, setViewer] = useState<EventViewer | null>(null);
  /** The token the viewer copy belongs to: set when its fetch finishes, even if it failed. */
  const [viewerFor, setViewerFor] = useState<string | null>(null);
  const [viewerKey, setViewerKey] = useState(0);
  const [preparing, setPreparing] = useState(false);
  const [checkingArrival, setCheckingArrival] = useState(false);
  // The token the sheet opened with stays with it, so a sign-out (a blocked account) still shows its last page.
  const [sheet, setSheet] = useState<{ prepared: Prepared; initialPage: JoinPage | null; key: number; token: string } | null>(null);
  const [welcome, setWelcome] = useState<EventViewer | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" | "warning" } | null>(null);
  const [showAuth, setShowAuth] = useState(false);
  const [authScreen, setAuthScreen] = useState<"googleProfile" | undefined>(undefined);
  const [pending, setPending] = useState<{ kind: "open" } | null>(null);
  const [contact, setContact] = useState(false);
  const { openInApp, showStore, closeStore } = useOpenInApp("event", postId);

  // The viewer's own copy of the event, once the token is known, and again when the tab comes back.
  useEffect(() => {
    if (!isAuthenticated || !token) {
      setViewer(null);
      return;
    }
    let cancelled = false;
    void fetchEvent(token, postId).then((fresh) => {
      if (cancelled) return;
      if (fresh === "blocked") {
        // Signed out with the reason, like iOS's blocked cover.
        logout();
        setSheet({
          prepared: { event: publicEvent, membership: null, tickets: null, ticketsError: null, blocked: true },
          initialPage: null,
          key: Date.now(),
          token,
        });
      } else if (fresh) setViewer(fresh);
      setViewerFor(token);
    });
    return () => {
      cancelled = true;
    };
    // publicEvent only fills the blocked page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId, isAuthenticated, token, viewerKey, logout]);

  // iOS refreshes on pull; the web refreshes when the tab is looked at again (at most every 10 s).
  useEffect(() => {
    let last = Date.now();
    const onVisible = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 10_000) return;
      last = Date.now();
      setViewerKey((k) => k + 1);
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, []);

  // Back from Google sign-in: finish the profile (the auth callback page sets this flag).
  useEffect(() => {
    try {
      if (localStorage.getItem("togeda_google_auth_complete")) {
        localStorage.removeItem("togeda_google_auth_complete");
        setAuthScreen("googleProfile");
        setShowAuth(true);
      }
    } catch {
      // storage unavailable
    }
  }, []);

  const event = viewer ?? publicEvent;
  const viewerReady = isAuthenticated && token !== null && viewerFor === token;

  // Who's looking is known only in the browser: until then the button shows it's loading instead of a
  // label that may change (Join → Leave). A saved sign-in is restored just after the first render.
  const [mounted, setMounted] = useState(false);
  const [savedSignIn, setSavedSignIn] = useState(false);
  useEffect(() => {
    setSavedSignIn(hasSavedToken());
    setMounted(true);
  }, []);

  /** A fresh copy from the sheet: the button, and the server-rendered page (counts). */
  const publish = useCallback(
    (fresh: EventViewer) => {
      setViewer(fresh);
      router.refresh();
    },
    [router],
  );

  const openNow = useCallback(
    async (opts: { waitForTier?: boolean } = {}) => {
      if (!token) return;
      setPreparing(true);
      try {
        const prepared = await prepareJoin(token, postId, viewer ?? publicEvent, opts);
        if (prepared.blocked) logout();
        // prepare() fetched it; the page behind should show the same.
        if (!prepared.blocked) setViewer(prepared.event);
        setSheet({ prepared, initialPage: null, key: Date.now(), token });
      } finally {
        setPreparing(false);
      }
    },
    [token, postId, viewer, publicEvent, logout],
  );

  const open = useCallback(() => {
    if (preparing) return;
    if (!token) {
      setPending({ kind: "open" });
      setAuthScreen(undefined);
      setShowAuth(true);
      return;
    }
    void openNow();
  }, [preparing, token, openNow]);

  // Signed in: once the sign-in window closes and this viewer is known, open the sheet they asked for.
  useEffect(() => {
    if (showAuth || !pending) return;
    if (!isAuthenticated || !token) {
      setPending(null);
      return;
    }
    if (!viewerReady) return;
    setPending(null);
    void openNow();
  }, [showAuth, pending, isAuthenticated, token, viewerReady, openNow]);

  /** Back from a Stripe redirect: wait for the webhook, then the welcome or the result. */
  const finishReturn = useCallback(async () => {
    if (!token) return;
    setPreparing(true);
    try {
      const fresh = await refreshAfterPayment(token, postId, viewer ?? publicEvent);
      publish(fresh);
      const outcome = outcomeAfter(fresh, true);
      if (outcome === "joined") setWelcome(fresh);
      else {
        setSheet({
          prepared: { event: fresh, membership: null, tickets: null, ticketsError: null, blocked: false },
          initialPage: { kind: "result", outcome },
          key: Date.now(),
          token,
        });
      }
    } finally {
      setPreparing(false);
    }
  }, [token, postId, viewer, publicEvent, publish]);

  // The saved sign-in is restored after the first render: give it a moment before treating the visitor as signed out.
  const [authSettled, setAuthSettled] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setAuthSettled(true), 1500);
    return () => clearTimeout(id);
  }, []);

  const loading = !mounted || (isAuthenticated ? !viewerReady : savedSignIn && !authSettled);

  // URL triggers run once, after this viewer is known (signed in) or sign-in has settled (signed out).
  const handledTrigger = useRef(false);
  useEffect(() => {
    if (!trigger || handledTrigger.current) return;
    if (!isAuthenticated && !authSettled && hasSavedToken()) return;
    if (isAuthenticated && !viewerReady) return;
    handledTrigger.current = true;
    router.replace(`${pathname}?id=${encodeURIComponent(postId)}`, { scroll: false });
    if (!isAuthenticated || !token) return;
    if (trigger.kind === "return") void finishReturn();
    else if (trigger.kind === "tierReturn") void openNow({ waitForTier: true });
    else {
      void eventsApi.releaseCheckoutHold(token, postId, trigger.paymentIntentId).catch(() => undefined);
      setToast({ message: "Payment failed. Please try again.", tone: "error" });
    }
  }, [trigger, isAuthenticated, authSettled, viewerReady, router, pathname, postId, finishReturn, openNow, token]);

  /** The event page's own Confirm Arrival: the same check, inline, with the message over the page (R33). */
  const confirmArrival = useCallback(() => {
    if (!token || checkingArrival) return;
    setCheckingArrival(true);
    void checkArrival(token, postId)
      .then((result) => {
        if (result.kind === "confirmed") {
          publish({ ...(viewer ?? publicEvent), currentUserArrivalStatus: "ARRIVED" });
          return;
        }
        const message = arrivalMessage(result);
        if (message) setToast({ message, tone: "warning" });
      })
      .finally(() => setCheckingArrival(false));
  }, [token, checkingArrival, postId, publish, viewer, publicEvent]);

  const button = eventPageButton(event, event.isOwner, new Date());
  const removedCaption = button.kind === "removed" ? removedMessage(event.clubBannedForCurrentUser) : null;

  return (
    <EventJoinContext.Provider
      value={{ event, button, loading, preparing, checkingArrival, removedCaption, open, confirmArrival }}
    >
      {children}
      {sheet && (
        <EventJoinSheet
          key={sheet.key}
          token={token ?? sheet.token}
          prepared={sheet.prepared}
          initialPage={sheet.initialPage}
          onClose={() => setSheet(null)}
          onChanged={publish}
          onJoined={(fresh) => {
            setSheet(null);
            setWelcome(fresh);
          }}
          onDeleted={() => {
            setSheet(null);
            setToast({ message: "Event deleted", tone: "success" });
            // The refresh shows the page's "not available" state, which drops this toast: let it be read first.
            setTimeout(() => router.refresh(), 1500);
          }}
          onAccountBlocked={logout}
          checkArrival={() => checkArrival(token ?? sheet.token, postId)}
          onContactOrganizer={() => setContact(true)}
          suspended={contact || showStore}
        />
      )}
      {welcome && (
        <EventWelcomeSheet
          event={welcome}
          onClose={() => setWelcome(null)}
          onToast={(message) => setToast({ message, tone: "success" })}
        />
      )}
      {showAuth && <AuthModal type="event" id={postId} initialScreen={authScreen} onClose={() => setShowAuth(false)} />}
      {contact && (
        <ContactOrganizerModal type="event" ownerName={ownerName} onOpenApp={openInApp} onClose={() => setContact(false)} />
      )}
      {showStore && <StoreModal type="event" variant="contact" onClose={closeStore} />}
      {toast && (
        <Toast
          message={toast.message}
          tone={toast.tone}
          duration={toast.tone === "warning" ? 2500 : 3000}
          onDone={() => setToast(null)}
        />
      )}
    </EventJoinContext.Provider>
  );
}
