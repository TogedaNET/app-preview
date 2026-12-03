"use client";

import type { loadStripe } from "@stripe/stripe-js";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ClubMemberRole, StripePaymentSheet } from "~/lib/api/types";
import { clubsApi } from "~/lib/app-api/clubs";
import { participationApi } from "~/lib/app-api/participation";
import type { ClubMembershipResponse, ClubStatusResponse, MembershipTier } from "~/lib/app-api/types/clubs";
import type { CheckoutMode, CheckoutOutcome } from "../logic/checkout";
import {
  assumeJoined,
  assumeRequestCancelled,
  CLUB_REMOVED_MESSAGE,
  type ClubEntryFacts,
  type ClubJoinStep,
  type ClubSheetPage,
  clubSheetEntry,
  progress,
} from "../logic/entry";
import { banMessage, isAccountBlocked } from "~/lib/app-api/errors";
import { formatLongDate, parseDateTime } from "~/lib/format/dates";
import {
  EVENT_CLUB_REMOVED_MESSAGE,
  type GateClub,
  MEMBERSHIP_STARTS_LATER,
  MEMBERSHIP_STILL_ACTIVATING,
  membershipSteps,
  needsTier,
} from "../logic/gate";
import {
  leaveAlertMessage,
  type ManagerCta,
  managerMode,
  retryMessage,
  retryResult,
  undoOrResumeMessages,
  updateCardMessage,
} from "../logic/manager";
import { activeSubscription, currentTier } from "../logic/subscription";
import { preselectSingle } from "../logic/tiers-page";
import AuthModal from "~/features/auth/components/AuthModal";
import { useAuth } from "~/lib/session/AuthContext";
import { LazyStripeCheckout } from "~/features/payments/components/LazyStripeCheckout";
import { ConfirmDialog } from "~/components/ui/ConfirmDialog";
import { Sheet, SheetBody, SheetHeader } from "~/components/ui/Sheet";
import { Spinner } from "~/components/ui/Spinner";
import { CheckoutStep } from "./CheckoutStep";
import { stripeFor } from "~/features/payments/components/LazyStripeCheckout";
import { type ManagerBusy, ManagerView } from "./ManagerView";
import { ClubSummaryCard, type PublicClub, TierRowSkeleton } from "./parts";
import { PriceChangeStep } from "./PriceChangeStep";
import { RequestStep } from "./RequestStep";
import {
  BlockedPage,
  CancelRequestPage,
  ClubUnavailablePage,
  FreeJoinPage,
  JoinedResult,
  LeavePage,
  OutcomePage,
  OwnerPage,
  RemovedPage,
} from "./SimplePages";
import { TiersStep, type TiersLoadState } from "./TiersStep";

const StripeCheckout = LazyStripeCheckout;

type Page =
  | { kind: "loading" }
  | { kind: "activating" }
  | { kind: "request" }
  | { kind: "join" }
  | { kind: "tiers" }
  | { kind: "review"; tierId: string }
  | { kind: "resultJoined" }
  | { kind: "resultRequested" }
  | { kind: "clubRequested" }
  | { kind: "leave" }
  | { kind: "cancelRequest" }
  | { kind: "owner" }
  | { kind: "removed"; message: string }
  | { kind: "blocked" }
  | { kind: "clubUnavailable" }
  | { kind: "manager" }
  | { kind: "managerCheckout"; tierId: string }
  | { kind: "priceChange" }
  | { kind: "updateCard"; sheet: StripePaymentSheet; promise: ReturnType<typeof loadStripe> };

/** A commit a signed-out visitor pressed; it runs once they're signed in. */
type PendingAction = { kind: "request" } | { kind: "join" } | { kind: "joinFree"; tierId: string } | { kind: "review"; tierId: string };

export type MembershipSheetContext =
  | {
      kind: "club";
      /** join: the club sheet; manager: a tier member's manager; priceChange / finish: from a link or a Stripe redirect. */
      open: "join" | "manager" | "priceChange" | "finish";
      preselectTierId?: string | null;
      /** The tier a price-change link names: only a pending change for it opens. */
      priceChangeTierId?: string | null;
    }
  | {
      kind: "event";
      eventTitle: string;
      requiredTierIds: string[];
      /** The membership loaded before the sheet opened; null when it couldn't be. */
      initial: ClubMembershipResponse | null;
      /** The tier counts now: continue the event's own join. */
      onReady: () => void;
      /** Shown on the tiers page when it opens, e.g. a tier paid by redirect that is still activating. */
      initialMessage?: string | null;
      /** Where a Stripe redirect comes back to: the event page. */
      returnUrl: string;
    };

/** The viewer's standing in the club, kept fresh after every action. */
type Viewer = ClubEntryFacts & {
  currentUserRole: ClubMemberRole | "NORMAL" | null | undefined;
  isOwner: boolean;
  subscriptionTierId: string | null;
  subscriptionTierName: string | null;
};

type Data = Pick<ClubMembershipResponse, "tiers" | "subscription" | "pendingPriceChange" | "tiersLoadFailed">;

const SIGNED_OUT: Omit<Viewer, "askToJoin" | "hasTiers" | "membersCount"> = {
  currentUserStatus: "NOT_PARTICIPATING",
  currentUserRole: null,
  bannedForCurrentUser: false,
  isOwner: false,
  subscriptionTierId: null,
  subscriptionTierName: null,
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function viewerFromStatus(status: ClubStatusResponse): Viewer {
  return {
    currentUserStatus: status.currentUserStatus,
    currentUserRole: status.currentUserRole,
    askToJoin: status.askToJoin,
    hasTiers: status.hasTiers,
    bannedForCurrentUser: status.bannedForCurrentUser,
    membersCount: status.membersCount,
    isOwner: status.isOwner,
    subscriptionTierId: status.subscriptionTierId,
    subscriptionTierName: status.subscriptionTierName,
  };
}

function viewerFromMembership(m: ClubMembershipResponse): Viewer {
  return {
    currentUserStatus: m.club.currentUserStatus,
    currentUserRole: m.club.currentUserRole,
    askToJoin: m.club.askToJoin,
    hasTiers: m.club.hasTiers,
    bannedForCurrentUser: m.club.bannedForCurrentUser,
    membersCount: m.club.membersCount,
    isOwner: m.isOwner,
    subscriptionTierId: m.subscription?.tierId ?? null,
    subscriptionTierName: m.subscription?.tierName ?? null,
  };
}

/** The club facts the pages show, from a loaded membership. */
function publicFrom(m: ClubMembershipResponse): PublicClub {
  return {
    id: m.club.id,
    title: m.club.title,
    image: m.club.image,
    place: m.club.place,
    askToJoin: m.club.askToJoin,
    hasTiers: m.club.hasTiers,
    membersCount: m.club.membersCount,
  };
}

const gateFacts = (v: Viewer): GateClub => ({
  currentUserStatus: v.currentUserStatus,
  currentUserRole: v.currentUserRole,
  askToJoin: v.askToJoin,
  subscriptionTierId: v.subscriptionTierId,
});

function pageFor(step: ClubSheetPage): Page {
  switch (step) {
    case "request":
    case "join":
    case "tiers":
    case "leave":
    case "cancelRequest":
    case "owner":
      return { kind: step };
    case "review":
      return { kind: "tiers" };
    case "resultJoined":
      return { kind: "resultJoined" };
    case "resultRequested":
      return { kind: "resultRequested" };
    case "removed":
      return { kind: "removed", message: CLUB_REMOVED_MESSAGE };
  }
}

function asSheetPage(page: Page): ClubSheetPage | null {
  switch (page.kind) {
    case "request":
    case "join":
    case "tiers":
    case "review":
    case "resultJoined":
    case "resultRequested":
      return page.kind;
    default:
      return null;
  }
}

const COMPACT: ReadonlySet<Page["kind"]> = new Set([
  "request",
  "join",
  "leave",
  "cancelRequest",
  "owner",
  "removed",
  "blocked",
  "clubUnavailable",
  "resultJoined",
  "resultRequested",
  "clubRequested",
]);

/**
 * The one sheet for a club's membership: joining (request, free join, tier pick and checkout),
 * cancelling a request, leaving, the tier manager for members, and the club steps of a
 * members-only event. Ports iOS ClubJoinSheet, ClubTiersListView and the event membership steps.
 */
export function MembershipSheet({
  clubId,
  publicClub,
  publicTiers,
  knownStatus,
  context,
  onClose,
  onChanged,
  embedded,
}: {
  clubId: string;
  publicClub: PublicClub;
  publicTiers: MembershipTier[];
  /** The viewer's status the page already has (null signed out). */
  knownStatus: ClubStatusResponse | null;
  context: MembershipSheetContext;
  onClose: () => void;
  /** Something changed on the server: the page refreshes its status and data. */
  onChanged: () => void;
  /**
   * Drawn inside another sheet's frame (the event join sheet): only the header and body render here,
   * the frame's state goes up through `onFrame`, and the progress bar counts `extraSteps` more steps
   * after the membership ones.
   */
  embedded?: {
    titleId: string;
    extraSteps: number;
    onFrame: (frame: { busy: boolean; dismissible: boolean; suspended: boolean }) => void;
  };
}) {
  const { token, isAuthenticated, logout } = useAuth();
  const returnBase = `/club?id=${encodeURIComponent(clubId)}`;

  const initialViewer = (): Viewer => {
    if (context.kind === "event" && context.initial) return viewerFromMembership(context.initial);
    if (knownStatus) return viewerFromStatus(knownStatus);
    return { ...SIGNED_OUT, askToJoin: publicClub.askToJoin, hasTiers: publicClub.hasTiers, membersCount: publicClub.membersCount };
  };

  const [viewer, setViewer] = useState<Viewer>(initialViewer);
  // The event page only knows the club's id: its title and photo come with the membership.
  const [clubInfo, setClubInfo] = useState<PublicClub>(() =>
    context.kind === "event" && context.initial ? publicFrom(context.initial) : publicClub,
  );
  const [data, setData] = useState<Data | null>(() =>
    context.kind === "event" && context.initial ? context.initial : null,
  );
  const [loadState, setLoadState] = useState<TiersLoadState>(() =>
    (context.kind === "event" && context.initial) || !token ? "loaded" : "loading",
  );
  const [stack, setStack] = useState<Page[]>([{ kind: "loading" }]);
  const [journey, setJourney] = useState<ClubJoinStep[]>([]);
  const [selectedTierId, setSelectedTierId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [stepBusy, setStepBusy] = useState(false);
  const [managerBusy, setManagerBusy] = useState<ManagerBusy>(null);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(() => (context.kind === "event" ? (context.initialMessage ?? null) : null));
  const [notice, setNotice] = useState<string | null>(null);
  const [adminOnlyAlert, setAdminOnlyAlert] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    // Set on every mount: React's development mode mounts twice.
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const page = stack[stack.length - 1] ?? { kind: "loading" };
  const tiers = data?.tiers ?? (token ? [] : publicTiers);
  const subscription = data?.subscription ?? null;
  const club: PublicClub = { ...clubInfo, membersCount: viewer.membersCount };
  const requiredTierIds = context.kind === "event" ? context.requiredTierIds : null;
  const allowedTierIds = requiredTierIds ? new Set(requiredTierIds) : null;
  const isAdmin = viewer.currentUserRole === "ADMIN";

  // A success message disappears on its own (iOS toast, 3.5 s).
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(id);
  }, [notice]);

  // ── Navigation ──────────────────────────────────────────────────────────────

  const push = useCallback((next: Page) => {
    setError(null);
    setStack((s) => [...s, next]);
  }, []);

  const back = useCallback(() => {
    setError(null);
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  }, []);

  const replaceAll = useCallback((next: Page, nextJourney?: ClubJoinStep[]) => {
    setError(null);
    setStack([next]);
    if (nextJourney) setJourney(nextJourney);
  }, []);

  /** Back to the manager after a checkout. */
  const popToManager = useCallback(() => {
    setStack((s) => {
      const index = s.findIndex((p) => p.kind === "manager");
      return index >= 0 ? s.slice(0, index + 1) : [{ kind: "manager" }];
    });
  }, []);

  // ── Loading ─────────────────────────────────────────────────────────────────

  /** The club, its tiers, the subscription and any price change, as the viewer. */
  // Each load is numbered; an older answer never overwrites a newer one.
  const loadSeq = useRef(0);
  const load = useCallback(
    async (withToken: string, settleDelay = false): Promise<ClubMembershipResponse | null> => {
      // Pending tier and cancel state can lag a moment behind the mutation's answer.
      if (settleDelay) await sleep(700);
      const seq = ++loadSeq.current;
      try {
        const res = await clubsApi.getClubMembership(withToken, clubId);
        if (!mountedRef.current) return null;
        if (seq !== loadSeq.current) return res.ok ? res.data : null;
        if (!res.ok) {
          if (isAccountBlocked(res)) {
            logout();
            replaceAll({ kind: "blocked" }, []);
            return null;
          }
          setLoadState((s) => (s === "loaded" && data ? "loaded" : "failed"));
          return null;
        }
        setData(res.data);
        setViewer(viewerFromMembership(res.data));
        setClubInfo(publicFrom(res.data));
        setLoadState(res.data.tiersLoadFailed && res.data.tiers.length === 0 ? "failed" : "loaded");
        return res.data;
      } catch {
        if (mountedRef.current) setLoadState((s) => (s === "loaded" && data ? "loaded" : "failed"));
        return null;
      }
    },
    [clubId, data, logout, replaceAll],
  );

  /** The current tier is picked while subscribed (ClubTiersListView.primeSelection). */
  const primeSelection = useCallback((m: ClubMembershipResponse | null) => {
    if (!m) return;
    if (m.club.currentUserRole === "ADMIN") {
      setSelectedTierId(null);
      return;
    }
    const active = activeSubscription(m.subscription);
    if (active) setSelectedTierId(active.tierId);
  }, []);

  /** Polls the club up to 4 times, a second apart (MembershipActions.waitForClub). */
  const pollStatus = useCallback(
    async (withToken: string, isDone: (s: ClubStatusResponse) => boolean): Promise<{ status: ClubStatusResponse | null; done: boolean }> => {
      let latest: ClubStatusResponse | null = null;
      for (let attempt = 0; attempt < 4; attempt++) {
        if (attempt > 0) await sleep(1000);
        if (!mountedRef.current) break;
        try {
          const res = await clubsApi.getClubStatus(withToken, clubId);
          if (res.ok) {
            latest = res.data;
            if (isDone(res.data)) return { status: res.data, done: true };
          }
        } catch {
          // keep polling
        }
      }
      return { status: latest, done: false };
    },
    [clubId],
  );

  /** Re-reads the viewer after an action; when that fails, applies what the action did. */
  const reloadViewer = useCallback(
    async (withToken: string, assumed: (v: Viewer) => Viewer): Promise<Viewer> => {
      try {
        const res = await clubsApi.getClubStatus(withToken, clubId);
        if (res.ok) {
          const next = viewerFromStatus(res.data);
          setViewer(next);
          return next;
        }
      } catch {
        // fall through to the assumed result
      }
      const next = assumed(viewer);
      setViewer(next);
      return next;
    },
    [clubId, viewer],
  );

  // ── Opening ─────────────────────────────────────────────────────────────────

  const openedRef = useRef(false);
  useEffect(() => {
    if (openedRef.current) return;
    openedRef.current = true;

    if (context.kind === "event") {
      const m = context.initial;
      if (!m) {
        replaceAll({ kind: "clubUnavailable" }, []);
        return;
      }
      openEventSteps(m);
      return;
    }

    if (context.open === "manager" || context.open === "priceChange") {
      replaceAll({ kind: "manager" }, []);
      if (!token) return;
      void load(token).then((m) => {
        primeSelection(m);
        // A tier clicked in the page's Membership section starts picked.
        const preselect = context.preselectTierId;
        if (preselect && m?.tiers.some((t) => t.id === preselect && t.isPickable) && m.club.currentUserRole !== "ADMIN") {
          setSelectedTierId(preselect);
        }
        if (context.open === "priceChange") {
          // Couldn't load: the manager shows its Try again. No change pending for that tier: just the page.
          if (!m) return;
          const wanted = context.priceChangeTierId;
          if (m.pendingPriceChange && (!wanted || m.pendingPriceChange.tierId === wanted)) push({ kind: "priceChange" });
          else onClose();
        }
      });
      return;
    }

    if (context.open === "finish") {
      replaceAll({ kind: "activating" }, ["tiers", "review"]);
      if (token) void finishClubMembership(token);
      return;
    }

    const entry = clubSheetEntry(viewer, viewer.isOwner);
    replaceAll(pageFor(entry.first), entry.journey);
    const preselect = context.preselectTierId;
    if (preselect && entry.first === "tiers") {
      const tier = publicTiers.find((t) => t.id === preselect);
      if (tier?.isPickable) setSelectedTierId(tier.id);
    }
    if (token) void load(token);
    // Decided once, when the sheet opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Plans the club steps of a members-only event from a loaded membership. */
  function openEventSteps(m: ClubMembershipResponse) {
    if (context.kind !== "event") return;
    if (m.club.bannedForCurrentUser) {
      replaceAll({ kind: "removed", message: EVENT_CLUB_REMOVED_MESSAGE }, []);
      return;
    }
    const steps = membershipSteps(context.requiredTierIds, gateFacts(viewerFromMembership(m)));
    if (steps.length === 0) {
      context.onReady();
      return;
    }
    const nextJourney: ClubJoinStep[] = steps.map((s) => (s === "clubRequest" ? "request" : s));
    const first = nextJourney[0] ?? "tiers";
    replaceAll(first === "request" ? { kind: "request" } : { kind: "tiers" }, nextJourney);
    const single = preselectSingle(m.tiers, new Set(context.requiredTierIds));
    if (single) setSelectedTierId(single);
  }

  // ── Sign-in, then resume ────────────────────────────────────────────────────

  function requireAuth(action: PendingAction): string | null {
    if (token) return token;
    setPending(action);
    setShowAuth(true);
    return null;
  }

  useEffect(() => {
    if (showAuth || !pending) return;
    const action = pending;
    setPending(null);
    if (!isAuthenticated || !token) return;
    void resume(token, action);
    // Runs once the sign-in window closes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAuth, pending, isAuthenticated, token]);

  async function resume(withToken: string, action: PendingAction) {
    setBusy(true);
    const m = await load(withToken);
    setBusy(false);
    onChanged();
    if (!m) {
      setError("Something went wrong. Please try again.");
      return;
    }
    const fresh = viewerFromMembership(m);
    // Already a member of a tier club: their place is the tier manager.
    if (fresh.currentUserStatus === "PARTICIPATING" && fresh.hasTiers && !fresh.isOwner) {
      replaceAll({ kind: "manager" }, []);
      primeSelection(m);
      return;
    }
    const entry = clubSheetEntry(fresh, fresh.isOwner);
    const expected = action.kind === "request" ? "request" : action.kind === "join" ? "join" : "tiers";
    if (entry.first !== expected) {
      replaceAll(pageFor(entry.first), entry.journey);
      return;
    }
    if (action.kind === "request") await request(withToken);
    else if (action.kind === "join") await joinFreeClub(withToken);
    else {
      const tier = m.tiers.find((t) => t.id === action.tierId);
      if (!tier) return;
      setSelectedTierId(tier.id);
      if (action.kind === "joinFree" && tier.monthlyPrice === 0 && !activeSubscription(m.subscription)) {
        await subscribeFree(withToken, tier);
      } else {
        push({ kind: "review", tierId: tier.id });
      }
    }
  }

  // ── Results of failures ─────────────────────────────────────────────────────

  function showRemoved(text: string) {
    setViewer((v) => ({ ...v, bannedForCurrentUser: true }));
    replaceAll({ kind: "removed", message: text }, []);
    onChanged();
  }

  /** A ban or a blocked account answers the same way whatever the action. True when handled. */
  function handleRefusal(res: { ok: false; status: number; data: { error?: string; code?: string } }): boolean {
    const ban = banMessage(res);
    if (ban) {
      showRemoved(ban);
      return true;
    }
    if (isAccountBlocked(res)) {
      logout();
      replaceAll({ kind: "blocked" }, []);
      return true;
    }
    return false;
  }

  // ── Club: request, join, cancel, leave ──────────────────────────────────────

  async function request(withToken?: string) {
    const t = withToken ?? requireAuth({ kind: "request" });
    if (!t) return;
    setBusy(true);
    setError(null);
    try {
      const res = await participationApi.join(t, { type: "club", id: clubId });
      if (!res.ok) {
        if (handleRefusal(res)) return;
        setError("Something went wrong. Please try again.");
        return;
      }
      const next = await reloadViewer(t, assumeJoined);
      onChanged();
      if (context.kind === "event") {
        if (next.currentUserStatus === "PARTICIPATING") await continueAfterApproval(t);
        else replaceAll({ kind: "clubRequested" }, []);
      } else {
        replaceAll({ kind: next.currentUserStatus === "PARTICIPATING" ? "resultJoined" : "resultRequested" });
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  /** The request page's own Cancel while the request is pending: it stays open. */
  async function cancelPendingRequest() {
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      const res = await participationApi.cancelJoin(token, { type: "club", id: clubId });
      if (!res.ok) {
        setError((context.kind === "event" ? banMessage(res) : null) ?? "Something went wrong. Please try again.");
        return;
      }
      await reloadViewer(token, assumeRequestCancelled);
      onChanged();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  /** Picks up an approval that came in since the sheet opened. Quiet: no errors. */
  const recheckApproval = useCallback(async () => {
    if (!token) return;
    try {
      const res = await clubsApi.getClubStatus(token, clubId);
      if (!res.ok || !mountedRef.current) return;
      const next = viewerFromStatus(res.data);
      setViewer(next);
      if (next.currentUserStatus !== "PARTICIPATING") return;
      onChanged();
      if (context.kind === "event") await continueAfterApproval(token);
      else replaceAll({ kind: "resultJoined" });
    } catch {
      // quiet
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, clubId]);

  // The request page re-checks each time it shows (R72).
  const requestShown = page.kind === "request";
  useEffect(() => {
    if (requestShown) void recheckApproval();
  }, [requestShown, recheckApproval]);

  async function joinFreeClub(withToken?: string) {
    const t = withToken ?? requireAuth({ kind: "join" });
    if (!t) return;
    setBusy(true);
    setError(null);
    try {
      const res = await participationApi.join(t, { type: "club", id: clubId });
      if (!res.ok) {
        if (handleRefusal(res)) return;
        setError("Couldn't join the club. Please try again.");
        return;
      }
      await reloadViewer(t, assumeJoined);
      onChanged();
      replaceAll({ kind: "resultJoined" });
    } catch {
      setError("Couldn't join the club. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  /** The leave and cancel pages close even when the call fails (R73). */
  async function leaveOrCancel(kind: "leave" | "cancel") {
    if (!token) return;
    setBusy(true);
    try {
      const res =
        kind === "leave"
          ? await participationApi.leave(token, { type: "club", id: clubId })
          : await participationApi.cancelJoin(token, { type: "club", id: clubId });
      if (res.ok) onChanged();
    } catch {
      // closes anyway
    } finally {
      setBusy(false);
      onClose();
    }
  }

  // ── Membership: free subscribe, finish ──────────────────────────────────────

  async function subscribeFree(withToken: string, tier: MembershipTier) {
    setBusy(true);
    setError(null);
    try {
      const res = await clubsApi.subscribeToTier(withToken, { clubId, tierId: tier.id, timing: "IMMEDIATE" });
      if (!res.ok) {
        if (handleRefusal(res)) return;
        setError("Couldn't start your subscription. Please try again.");
        return;
      }
    } catch {
      setError("Couldn't start your subscription. Please try again.");
      return;
    } finally {
      setBusy(false);
    }
    if (context.kind === "event") await finishEventMembership(withToken, false);
    else await finishClubMembership(withToken);
  }

  /** Waits until the club counts the user as a member (a paid tier activates through Stripe's webhook). */
  async function finishClubMembership(withToken: string) {
    setBusy(true);
    setFinishing(true);
    await load(withToken);
    const result = await pollStatus(withToken, (s) => s.currentUserStatus === "PARTICIPATING");
    if (!mountedRef.current) return;
    if (result.status) setViewer(viewerFromStatus(result.status));
    setFinishing(false);
    setBusy(false);
    onChanged();
    // The welcome shows even if it's still activating (R79).
    replaceAll({ kind: "resultJoined" });
  }

  /** Back from review to the tier list, so a finished payment can't be paid again. */
  function returnToTiers() {
    setStack((s) => (s[s.length - 1]?.kind === "review" ? s.slice(0, -1) : s));
  }

  /** Waits until the new tier counts for the event, then hands back to the event's join (R81). */
  async function finishEventMembership(withToken: string, scheduled: boolean) {
    if (context.kind !== "event") return;
    setBusy(true);
    setFinishing(true);
    await load(withToken, scheduled);
    if (scheduled) {
      setMessage(MEMBERSHIP_STARTS_LATER);
      returnToTiers();
      setFinishing(false);
      setBusy(false);
      return;
    }
    const required = context.requiredTierIds;
    const result = await pollStatus(withToken, (s) => !needsTier(required, gateFacts(viewerFromStatus(s))));
    if (!mountedRef.current) return;
    if (result.status) setViewer(viewerFromStatus(result.status));
    onChanged();
    if (!result.done) {
      setFinishing(false);
      setBusy(false);
      setMessage(MEMBERSHIP_STILL_ACTIVATING);
      returnToTiers();
      return;
    }
    setMessage(null);
    // Stays locked on "Activating your membership…" until the event's own steps take over (R79).
    context.onReady();
  }

  /** After the club approves inside the event gate: plan what's left and move on without a tap. */
  async function continueAfterApproval(withToken: string) {
    if (context.kind !== "event") return;
    const m = await load(withToken);
    if (!m) {
      setError("Something went wrong. Please try again.");
      return;
    }
    const steps = membershipSteps(context.requiredTierIds, gateFacts(viewerFromMembership(m))).filter((s) => s !== "clubRequest");
    if (steps.length === 0) {
      context.onReady();
      return;
    }
    const single = preselectSingle(m.tiers, new Set(context.requiredTierIds));
    if (single) setSelectedTierId(single);
    replaceAll({ kind: "tiers" }, ["request", ...steps]);
  }

  function onCheckoutCompleted(outcome: CheckoutOutcome) {
    if (!token) return;
    if (context.kind === "event") void finishEventMembership(token, outcome === "switchedScheduled");
    else void finishClubMembership(token);
  }

  // ── Manager ─────────────────────────────────────────────────────────────────

  const refreshManager = useCallback(
    async (withToken: string, settleDelay = false) => {
      const m = await load(withToken, settleDelay);
      primeSelection(m);
      onChanged();
      return m;
    },
    [load, primeSelection, onChanged],
  );

  async function onManagerCta(cta: ManagerCta) {
    if (!token) return;
    const current = currentTier(tiers, subscription);
    if (cta.kind === "priceChange") {
      push({ kind: "priceChange" });
      return;
    }
    if (cta.kind === "join") {
      const tier = tiers.find((t) => t.id === selectedTierId);
      if (!tier) return;
      if (tier.monthlyPrice === 0) {
        setManagerBusy("cta");
        setError(null);
        try {
          const res = await clubsApi.subscribeToTier(token, { clubId, tierId: tier.id, timing: "IMMEDIATE" });
          if (!res.ok) {
            if (handleRefusal(res)) return;
            setError("Couldn't start your subscription. Please try again.");
            return;
          }
          await refreshManager(token);
        } catch {
          setError("Couldn't start your subscription. Please try again.");
        } finally {
          setManagerBusy(null);
        }
        return;
      }
      push({ kind: "managerCheckout", tierId: tier.id });
      return;
    }
    if (cta.kind === "switch") {
      // Every switch takes effect now; the checkout shows the credit for unused time (product decision).
      if (tiers.some((t) => t.id === cta.tierId)) push({ kind: "managerCheckout", tierId: cta.tierId });
      return;
    }
    // Undo a scheduled switch, or resume a subscription set to end.
    const staying = current?.name ?? subscription?.tierName ?? "your current tier";
    const copy = undoOrResumeMessages(cta.kind === "undoSwitch", staying);
    setManagerBusy("cta");
    setError(null);
    try {
      const res = await clubsApi.cancelPendingTierSwitch(token, { clubId });
      if (!res.ok) {
        setError(copy.failure);
        return;
      }
      await refreshManager(token, true);
      setNotice(copy.success);
    } catch {
      setError(copy.failure);
    } finally {
      setManagerBusy(null);
    }
  }

  async function onManagerCheckoutCompleted(outcome: CheckoutOutcome, target: MembershipTier) {
    if (!token) return;
    popToManager();
    if (outcome === "switchedScheduled") {
      const m = await refreshManager(token, true);
      const sub = m?.subscription ?? subscription;
      const start = parseDateTime(sub?.pendingTierStartDate ?? sub?.currentPeriodEnd);
      setNotice(`Scheduled — ${target.name} starts ${start ? formatLongDate(start) : "the end of your period"}.`);
      return;
    }
    // A paid tier activates through Stripe's webhook a moment after the payment. Wait for it
    // (4 tries, a second apart, like the join sheet) so the manager never offers to pay again.
    setManagerBusy("cta");
    let m: ClubMembershipResponse | null = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      if (attempt > 0) await sleep(1000);
      if (!mountedRef.current) return;
      m = await load(token);
      if (activeSubscription(m?.subscription)?.tierId === target.id) break;
    }
    primeSelection(m);
    onChanged();
    setManagerBusy(null);
  }

  async function leaveFromManager() {
    if (!token) return;
    setConfirmLeave(false);
    setManagerBusy("leave");
    setError(null);
    try {
      const res = await participationApi.leave(token, { type: "club", id: clubId });
      if (!res.ok) {
        setError("Couldn't leave the club. Please try again.");
        return;
      }
      onChanged();
      onClose();
    } catch {
      setError("Couldn't leave the club. Please try again.");
    } finally {
      setManagerBusy(null);
    }
  }

  async function retryPayment(): Promise<ReturnType<typeof retryResult>> {
    if (!token) return "declined";
    try {
      const res = await clubsApi.retrySubscriptionPayment(token, { clubId });
      return retryResult(res.ok ? { ok: true, success: res.data.success } : { ok: false });
    } catch {
      return "declined";
    }
  }

  async function onRetryPayment() {
    if (!token) return;
    setManagerBusy("retry");
    setError(null);
    const result = await retryPayment();
    if (result !== "declined") await refreshManager(token);
    const text = retryMessage(result);
    if (text.tone === "success") setNotice(text.text);
    else setError(text.text);
    setManagerBusy(null);
  }

  async function onUpdateCard() {
    if (!token) return;
    setManagerBusy("card");
    setError(null);
    try {
      const res = await clubsApi.updateSubscriptionCard(token, { clubId });
      if (!res.ok) {
        setError("Couldn't update your card. Please try again.");
        return;
      }
      push({ kind: "updateCard", sheet: res.data, promise: stripeFor(res.data) });
    } catch {
      setError("Couldn't update your card. Please try again.");
    } finally {
      setManagerBusy(null);
    }
  }

  /** New card saved: settle the overdue invoice with it. */
  async function onCardSaved() {
    if (!token) return;
    back();
    setManagerBusy("card");
    const result = await retryPayment();
    await refreshManager(token);
    const text = updateCardMessage(result);
    if (text.tone === "success") setNotice(text.text);
    else setError(text.text);
    setManagerBusy(null);
  }

  async function resolvePriceChange(decision: "accept" | "decline"): Promise<boolean> {
    if (!token || !data?.pendingPriceChange) return false;
    try {
      const res = await clubsApi.resolvePriceChange(token, { clubId, tierId: data.pendingPriceChange.tierId, decision });
      return res.ok;
    } catch {
      return false;
    }
  }

  const afterPriceChange = useCallback(() => {
    back();
    if (token) void refreshManager(token);
  }, [back, token, refreshManager]);

  // ── Rendering ───────────────────────────────────────────────────────────────

  const current = currentTier(tiers, subscription);
  const sheetStack = stack.map(asSheetPage).filter((p): p is ClubSheetPage => p !== null);
  const bar = progress(journey, sheetStack);
  const compact = COMPACT.has(page.kind) && journey.length <= 1;
  const isResult = page.kind === "resultJoined" || page.kind === "resultRequested" || page.kind === "clubRequested";
  const anyBusy = busy || stepBusy || managerBusy !== null || finishing;
  const canBack = stack.length > 1 && !isResult && page.kind !== "priceChange" && page.kind !== "activating";

  const title = (() => {
    switch (page.kind) {
      case "tiers":
      case "loading":
        return "Membership";
      case "review":
        return "Review";
      case "request":
        return context.kind === "event" ? "Club approval" : "Approval needed";
      case "manager":
        return club.title;
      case "managerCheckout":
      case "updateCard":
        return "Checkout";
      case "priceChange":
        return "Price update";
      case "activating":
        return "Membership";
      default:
        return club.title;
    }
  })();

  function renderPage() {
    switch (page.kind) {
      case "loading":
        return (
          <div className="flex flex-col gap-3" aria-busy>
            {[0, 1, 2].map((i) => (
              <TierRowSkeleton key={i} />
            ))}
          </div>
        );
      case "activating":
        return (
          <div role="status" className="flex flex-col items-center gap-3 py-12">
            <Spinner className="h-6 w-6 text-white" />
            <p className="text-sm font-semibold text-white">Activating your membership…</p>
          </div>
        );
      case "request":
        return (
          <RequestStep
            club={club}
            context={context.kind}
            isPending={viewer.currentUserStatus === "IN_QUEUE"}
            error={error}
            busy={busy}
            onRequest={() => void request()}
            onCancel={() => void cancelPendingRequest()}
          />
        );
      case "join":
        return <FreeJoinPage club={club} error={error} busy={busy} onJoin={() => void joinFreeClub()} />;
      case "tiers":
        return (
          <TiersStep
            club={club}
            tiers={tiers}
            loadState={token ? loadState : "loaded"}
            subscription={subscription}
            pendingPriceChange={data?.pendingPriceChange ?? null}
            allowedTierIds={allowedTierIds}
            selectedTierId={selectedTierId}
            message={message}
            error={error}
            busy={busy}
            onSelect={setSelectedTierId}
            onAdminOnly={() => setAdminOnlyAlert(true)}
            onRetry={() => {
              if (!token) return;
              setLoadState("loading");
              void load(token);
            }}
            onReviewPriceChange={() => push({ kind: "priceChange" })}
            onFixPayment={() => replaceAll({ kind: "manager" }, [])}
            onContinueCurrent={() => {
              if (token) void finishEventMembership(token, false);
            }}
            onJoinFree={(tier) => {
              const t = requireAuth({ kind: "joinFree", tierId: tier.id });
              if (t) void subscribeFree(t, tier);
            }}
            onReview={(tier) => {
              setSelectedTierId(tier.id);
              if (requireAuth({ kind: "review", tierId: tier.id })) push({ kind: "review", tierId: tier.id });
            }}
          />
        );
      case "review":
      case "managerCheckout": {
        const target = tiers.find((t) => t.id === page.tierId);
        if (!target || !token) return null;
        const inManager = page.kind === "managerCheckout";
        const mode: CheckoutMode =
          inManager && managerMode(subscription) === "notSubscribed"
            ? { kind: "initialJoin" }
            : current
              ? { kind: "switching", current }
              : { kind: "initialJoin" };
        return (
          <CheckoutStep
            token={token}
            clubId={clubId}
            target={target}
            mode={mode}
            timing="IMMEDIATE"
            currentPeriodEnd={subscription?.currentPeriodEnd}
            returnUrl={
              context.kind === "event"
                ? `${window.location.origin}${context.returnUrl}`
                : `${window.location.origin}${returnBase}&tiers=${inManager ? "1" : "return"}`
            }
            finishing={!inManager && finishing}
            onBusyChange={setStepBusy}
            onCompleted={(outcome) => (inManager ? void onManagerCheckoutCompleted(outcome, target) : onCheckoutCompleted(outcome))}
            onBanned={showRemoved}
          />
        );
      }
      case "manager":
        return (
          <ManagerView
            club={club}
            isAdmin={isAdmin}
            isOwner={viewer.isOwner}
            isParticipating={viewer.currentUserStatus === "PARTICIPATING"}
            tiers={tiers}
            loadState={token ? loadState : "failed"}
            subscription={subscription}
            pendingPriceChange={data?.pendingPriceChange ?? null}
            selectedTierId={selectedTierId}
            error={error}
            notice={notice}
            busy={managerBusy}
            onSelect={setSelectedTierId}
            onAdminOnly={() => setAdminOnlyAlert(true)}
            onRetryLoad={() => {
              if (!token) return;
              setLoadState("loading");
              void load(token).then(primeSelection);
            }}
            onCta={(cta) => void onManagerCta(cta)}
            onLeave={() => setConfirmLeave(true)}
            onRetryPayment={() => void onRetryPayment()}
            onUpdateCard={() => void onUpdateCard()}
          />
        );
      case "updateCard":
        return (
          <div className="flex flex-col gap-4">
            <StripeCheckout
              stripePromise={page.promise}
              clientSecret={page.sheet.clientSecret}
              returnUrl={`${window.location.origin}${returnBase}&tiers=1`}
              totalAmount={0}
              currencySymbol="€"
              payLabel="Save card"
              onSuccess={() => void onCardSaved()}
              onCancel={back}
            />
            <p className="text-center text-xs text-stone-500">
              Secured by <span className="font-semibold text-stone-400">Stripe</span>
            </p>
          </div>
        );
      case "priceChange": {
        const change = data?.pendingPriceChange;
        if (!change) return null;
        return (
          <PriceChangeStep
            club={club}
            tier={tiers.find((t) => t.id === change.tierId) ?? null}
            change={change}
            onAccept={() => resolvePriceChange("accept")}
            onDecline={() => resolvePriceChange("decline")}
            onDone={afterPriceChange}
          />
        );
      }
      case "resultJoined":
        return (
          <JoinedResult
            club={club}
            tierName={viewer.subscriptionTierName ?? activeSubscription(subscription)?.tierName ?? null}
            onDone={onClose}
          />
        );
      case "resultRequested":
        return (
          <OutcomePage
            icon="clock"
            tint="amber"
            title="Request sent"
            subtitle={`An admin of **${club.title}** will review your request. We'll notify you when you're in.`}
            card={<ClubSummaryCard club={club} />}
            onDone={onClose}
          />
        );
      case "clubRequested":
        return (
          <OutcomePage
            icon="paper-airplane"
            tint="blue"
            title={`Request sent to ${club.title || "the club"}`}
            subtitle="This event is for club members. Once a club admin approves you, come back to join it."
            onDone={onClose}
          />
        );
      case "leave":
        return <LeavePage club={club} busy={busy} onLeave={() => void leaveOrCancel("leave")} />;
      case "cancelRequest":
        return <CancelRequestPage club={club} busy={busy} onCancel={() => void leaveOrCancel("cancel")} />;
      case "owner":
        return <OwnerPage club={club} onClose={onClose} />;
      case "removed":
        return <RemovedPage message={page.message} onClose={onClose} />;
      case "blocked":
        return <BlockedPage onClose={onClose} />;
      case "clubUnavailable":
        return (
          <ClubUnavailablePage
            eventTitle={context.kind === "event" ? context.eventTitle : club.title}
            error={error}
            busy={busy}
            onRetry={() => void retryClubCheck()}
          />
        );
    }
  }

  /** Couldn't check the membership: try the club again (only on a click, R83). */
  async function retryClubCheck() {
    if (!token || context.kind !== "event") return;
    setBusy(true);
    setError(null);
    const m = await load(token);
    setBusy(false);
    if (!m) {
      setError("Still couldn't load the club. Check your connection and try again.");
      return;
    }
    openEventSteps(m);
  }

  const sheetTitle = page.kind === "blocked" ? "Access restricted" : title;
  const hideTitle = compact || isResult || page.kind === "priceChange";
  const dismissible = page.kind !== "priceChange";
  // Inside the event sheet the bar also counts the event's own steps after these.
  const shownProgress =
    embedded && journey.length > 0 && !isResult
      ? { step: bar?.step ?? 1, count: (bar?.count ?? journey.length) + embedded.extraSteps }
      : bar;

  const onFrame = embedded?.onFrame;
  useEffect(() => {
    onFrame?.({ busy: anyBusy, dismissible, suspended: showAuth });
  }, [onFrame, anyBusy, dismissible, showAuth]);

  return (
    <>
      {embedded ? (
        <>
          <SheetHeader
            titleId={embedded.titleId}
            title={sheetTitle}
            hideTitle={hideTitle}
            onClose={onClose}
            onBack={canBack ? back : null}
            progress={shownProgress}
            dismissible={dismissible}
            busy={anyBusy}
          />
          <SheetBody>{renderPage()}</SheetBody>
        </>
      ) : (
        <Sheet
          title={sheetTitle}
          hideTitle={hideTitle}
          onClose={onClose}
          onBack={canBack ? back : null}
          progress={bar}
          dismissible={dismissible}
          busy={anyBusy}
          suspended={showAuth}
        >
          {renderPage()}
        </Sheet>
      )}

      {adminOnlyAlert && (
        <ConfirmDialog
          title="Admin-only tier"
          message="Only a club admin can assign this tier. Please choose another tier to join."
          confirmLabel="OK"
          onConfirm={() => setAdminOnlyAlert(false)}
          onCancel={() => setAdminOnlyAlert(false)}
        />
      )}
      {confirmLeave && (
        <ConfirmDialog
          title={`Leave ${club.title}?`}
          message={leaveAlertMessage(isAdmin, (current?.monthlyPrice ?? 0) > 0)}
          confirmLabel="Cancel and leave"
          cancelLabel="Keep membership"
          destructive
          onConfirm={() => void leaveFromManager()}
          onCancel={() => setConfirmLeave(false)}
        />
      )}
      {showAuth && <AuthModal type="club" id={clubId} onClose={() => setShowAuth(false)} />}
    </>
  );
}

