"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { type ReactNode, createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { eventsApi } from "~/lib/app-api/events";
import { AppApiError, isAccountBlocked } from "~/lib/app-api/errors";
import type { EventViewer } from "~/lib/app-api/types/events";
import { STRIPE_RETURN_PARAMS, withoutParams } from "~/lib/links/urls";
import { eventStatusQuery } from "~/lib/query/events";
import { arrivalMessage } from "../logic/arrival";
import { type EventPageButton, type JoinPage, eventPageButton, outcomeAfter, removedMessage } from "../logic/rules";
import { withViewer } from "../logic/viewer";
import { AuthDialog } from "~/features/auth/components/AuthDialog";
import { useHasProfile } from "~/features/auth/hooks/useHasProfile";
import { usePendingJoin } from "~/hooks/usePendingJoin";
import { useSession } from "~/lib/session/SessionProvider";
import { ContactOrganizerModal, StoreModal, useOpenInApp } from "~/components/app-store/StoreModal";
import { Toast } from "~/components/ui/Toast";
import { EventJoinSheet } from "./EventJoinSheet";
import { EventWelcomeSheet } from "./EventWelcomeSheet";
import { checkArrival } from "../hooks/arrival-check";
import { type Prepared, prepareJoin, refreshAfterPayment } from "../hooks/prepare";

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
  /** The ⋯ menu's Delete on an ended event: the sheet's own host-delete page (ticket 3.5, D1). */
  openHostDelete: () => void;
  confirmArrival: () => void;
};

const EventJoinContext = createContext<EventJoinValue | null>(null);

export function useEventJoin(): EventJoinValue {
  const value = useContext(EventJoinContext);
  if (!value) throw new Error("useEventJoin must be used inside EventJoinProvider");
  return value;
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
  const queryClient = useQueryClient();
  const { key: sessionKey, signOut } = useSession();
  const signedIn = sessionKey !== null;
  const postId = publicEvent.id;
  const logout = useCallback(() => void signOut(), [signOut]);

  // The viewer's own copy of the event, once someone is signed in (prefetched by the page when it can),
  // and again when the tab is shown after 10 s. The sheet's reads land here too.
  const statusQuery = useQuery({ ...eventStatusQuery(postId), enabled: signedIn });
  const viewer = signedIn ? (statusQuery.data?.event ?? null) : null;
  const [preparing, setPreparing] = useState(false);
  const [checkingArrival, setCheckingArrival] = useState(false);
  const [sheet, setSheet] = useState<{ prepared: Prepared; initialPage: JoinPage | null; key: number } | null>(null);
  const [welcome, setWelcome] = useState<EventViewer | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" | "warning" } | null>(null);
  const [showAuth, setShowAuth] = useState(false);
  const hasProfile = useHasProfile();
  const [pending, setPending] = useState<{ kind: "open" } | null>(null);
  /** The same request, written into the address so it survives onboarding (ticket 1.5). */
  const pendingJoin = usePendingJoin();
  const [contact, setContact] = useState(false);
  const { openInApp, showStore, closeStore } = useOpenInApp("event", postId);

  /** Signed out with the reason, like iOS's blocked cover. Once per session. */
  const blockedSession = useRef<string | null>(null);
  const onBlocked = useCallback(() => {
    if (blockedSession.current === sessionKey) return;
    blockedSession.current = sessionKey;
    logout();
    setSheet({
      prepared: { event: publicEvent, membership: null, tickets: null, ticketsError: null, blocked: true },
      initialPage: null,
      key: Date.now(),
    });
  }, [sessionKey, logout, publicEvent]);

  // The page's own read. An open sheet answers a block it meets itself, as before 0.5.
  const blocked = statusQuery.error instanceof AppApiError && isAccountBlocked(statusQuery.error);
  useEffect(() => {
    if (blocked && !sheet) onBlocked();
  }, [blocked, sheet, onBlocked]);

  const event = viewer ?? publicEvent;
  /** This viewer's copy has been asked for (it may have failed: then the public copy stands). */
  const viewerReady = signedIn && statusQuery.isFetched;

  /** A fresh copy from the sheet: the button, and the server-rendered page (counts). */
  const publish = useCallback(
    (fresh: EventViewer) => {
      queryClient.setQueryData(eventStatusQuery(postId).queryKey, (old) => withViewer(old, fresh));
      router.refresh();
    },
    [queryClient, postId, router],
  );

  const openNow = useCallback(
    async (opts: { waitForTier?: boolean; initialPage?: JoinPage } = {}) => {
      if (!signedIn) return;
      setPreparing(true);
      try {
        // prepare() reads through the cache, so the page behind shows the same copy.
        const prepared = await prepareJoin(queryClient, postId, viewer ?? publicEvent, opts);
        if (prepared.blocked) onBlocked();
        else setSheet({ prepared, initialPage: opts.initialPage ?? null, key: Date.now() });
      } finally {
        setPreparing(false);
      }
    },
    [signedIn, queryClient, postId, viewer, publicEvent, onBlocked],
  );

  /**
   * Delete, from the ⋯ menu of an ended event. It opens the sheet's own host-delete page rather than
   * a second confirmation of its own, so the paid-event guard, the error banner and what happens
   * after a delete all stay in one place (ticket 3.5, D1).
   */
  const openHostDelete = useCallback(() => {
    if (preparing) return;
    void openNow({ initialPage: { kind: "host", action: "delete" } });
  }, [preparing, openNow]);

  const open = useCallback(() => {
    if (preparing) return;
    if (!signedIn) {
      setPending({ kind: "open" });
      // A brand-new account leaves this page for /onboarding, where memory does not reach.
      pendingJoin.remember();
      setShowAuth(true);
      return;
    }
    void openNow();
  }, [preparing, signedIn, openNow, pendingJoin]);

  // Coming back from onboarding: the page is new, so the request is read from the address.
  useEffect(() => {
    if (pendingJoin.wanted) setPending({ kind: "open" });
  }, [pendingJoin.wanted]);

  // Signed in: once the sign-in panel closes and this viewer is known, open the sheet they asked
  // for. A brand-new account is sent to /onboarding first (`AccountChecks`), so the sheet never
  // opens over a half-made account (1.5 Rule 34).
  //
  // It only *opens* the sheet: nothing here joins anything, whether the request came from memory or
  // from the address.
  useEffect(() => {
    if (showAuth || !pending) return;
    if (!signedIn) {
      setPending(null);
      pendingJoin.forget();
      return;
    }
    if (!viewerReady || hasProfile !== "yes") return;
    setPending(null);
    pendingJoin.forget();
    void openNow();
  }, [showAuth, pending, signedIn, viewerReady, hasProfile, openNow, pendingJoin]);

  /** Back from a Stripe redirect: wait for the webhook, then the welcome or the result. */
  const finishReturn = useCallback(async () => {
    if (!signedIn) return;
    setPreparing(true);
    try {
      const fresh = await refreshAfterPayment(queryClient, postId, viewer ?? publicEvent);
      publish(fresh);
      const outcome = outcomeAfter(fresh, true);
      if (outcome === "joined") setWelcome(fresh);
      else {
        setSheet({
          prepared: { event: fresh, membership: null, tickets: null, ticketsError: null, blocked: false },
          initialPage: { kind: "result", outcome },
          key: Date.now(),
        });
      }
    } finally {
      setPreparing(false);
    }
  }, [signedIn, queryClient, postId, viewer, publicEvent, publish]);

  // The server rendered who is signed in, so only their own copy of the event is awaited.
  const loading = signedIn && !viewerReady;

  // URL triggers run once: at once when signed out, after this viewer is known when signed in.
  const handledTrigger = useRef(false);
  useEffect(() => {
    if (!trigger || handledTrigger.current) return;
    if (signedIn && !viewerReady) return;
    handledTrigger.current = true;
    // Only the trigger leaves the address: a reload doesn't run it again, and a share link stays one.
    const here = window.location.pathname + window.location.search;
    const clean = withoutParams(here, ["join", ...STRIPE_RETURN_PARAMS]);
    if (clean !== here) router.replace(clean, { scroll: false });
    if (!signedIn) return;
    if (trigger.kind === "return") void finishReturn();
    else if (trigger.kind === "tierReturn") void openNow({ waitForTier: true });
    else {
      void eventsApi.releaseCheckoutHold(postId, trigger.paymentIntentId).catch(() => undefined);
      setToast({ message: "Payment failed. Please try again.", tone: "error" });
    }
  }, [trigger, signedIn, viewerReady, router, postId, finishReturn, openNow]);

  /** The event page's own Confirm Arrival: the same check, inline, with the message over the page (R33). */
  const confirmArrival = useCallback(() => {
    if (!signedIn || checkingArrival) return;
    setCheckingArrival(true);
    void checkArrival(postId)
      .then((result) => {
        if (result.kind === "confirmed") {
          publish({ ...(viewer ?? publicEvent), currentUserArrivalStatus: "ARRIVED" });
          return;
        }
        const message = arrivalMessage(result);
        if (message) setToast({ message, tone: "warning" });
      })
      .finally(() => setCheckingArrival(false));
  }, [signedIn, checkingArrival, postId, publish, viewer, publicEvent]);

  const button = eventPageButton(event, event.isOwner, new Date());
  const removedCaption = button.kind === "removed" ? removedMessage(event.clubBannedForCurrentUser) : null;

  return (
    <EventJoinContext.Provider
      value={{ event, button, loading, preparing, checkingArrival, removedCaption, open, openHostDelete, confirmArrival }}
    >
      {children}
      {sheet && (
        <EventJoinSheet
          key={sheet.key}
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
          checkArrival={() => checkArrival(postId)}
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
      {showAuth && (
        <AuthDialog onClose={() => setShowAuth(false)} onSignedIn={() => setShowAuth(false)} />
      )}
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
