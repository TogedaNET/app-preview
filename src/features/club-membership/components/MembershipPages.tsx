"use client";

import { LazyStripeCheckout as StripeCheckout } from "~/features/payments/components/LazyStripeCheckout";
import { Spinner } from "~/components/ui/Spinner";
import { clubPath } from "~/lib/links/urls";
import type { CheckoutMode } from "../logic/checkout";
import { managerMode } from "../logic/manager";
import type { Page } from "../logic/sheet-model";
import { activeSubscription, currentTier } from "../logic/subscription";
import type { ClubJoinActions } from "../hooks/useClubJoinActions";
import type { ManagerActions } from "../hooks/useManagerActions";
import type { MembershipFlow } from "../hooks/useMembershipFlow";
import { CheckoutStep } from "./CheckoutStep";
import { ManagerView } from "./ManagerView";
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
import { TiersStep } from "./TiersStep";

/** The sheet's title for a page. */
export function membershipTitle(page: Page, context: MembershipFlow["context"]["kind"], club: PublicClub): string {
  switch (page.kind) {
    case "tiers":
    case "loading":
    case "activating":
      return "Membership";
    case "review":
      return "Review";
    case "request":
      return context === "event" ? "Club approval" : "Approval needed";
    case "managerCheckout":
    case "updateCard":
      return "Checkout";
    case "priceChange":
      return "Price update";
    case "blocked":
      return "Access restricted";
    default:
      return club.title;
  }
}

/** The membership sheet's current page. */
export function MembershipPage({ flow, join, manager }: { flow: MembershipFlow; join: ClubJoinActions; manager: ManagerActions }) {
  const { clubId, context, signedIn, club, viewer, tiers, subscription, data, error, busy, nav, onClose } = flow;
  const page = nav.page;
  const current = currentTier(tiers, subscription);
  const returnBase = clubPath(clubId);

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
          <Spinner className="h-6 w-6 text-fg" />
          <p className="text-sm font-semibold text-fg">Activating your membership…</p>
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
          onRequest={() => void join.request()}
          onCancel={() => void join.cancelPendingRequest()}
        />
      );
    case "join":
      return <FreeJoinPage club={club} error={error} busy={busy} onJoin={() => void join.joinFreeClub()} />;
    case "tiers":
      return (
        <TiersStep
          club={club}
          tiers={tiers}
          loadState={flow.loadState}
          subscription={subscription}
          pendingPriceChange={data?.pendingPriceChange ?? null}
          allowedTierIds={flow.allowedTierIds}
          selectedTierId={flow.selectedTierId}
          message={flow.message}
          error={error}
          busy={busy}
          onSelect={flow.setSelectedTierId}
          onAdminOnly={() => flow.setAdminOnlyAlert(true)}
          onRetry={() => {
            if (signedIn) void flow.load();
          }}
          onReviewPriceChange={() => nav.push({ kind: "priceChange" })}
          // iOS opens the manager as a sheet *over* this page and returns to it on dismiss
          // (`MembershipTiersPage.swift:86-91`), so a members-only event join carries on once the
          // card is settled. Pushing keeps the journey, the progress bar and Back; replacing threw
          // all three away and left an event gate with nowhere to go back to.
          onFixPayment={() => nav.push({ kind: "manager" })}
          onContinueCurrent={() => {
            if (signedIn) void join.finishEventMembership(false);
          }}
          onJoinFree={(tier) => {
            if (flow.requireAuth({ kind: "joinFree", tierId: tier.id })) void join.subscribeFree(tier);
          }}
          onReview={(tier) => {
            flow.setSelectedTierId(tier.id);
            if (flow.requireAuth({ kind: "review", tierId: tier.id })) nav.push({ kind: "review", tierId: tier.id });
          }}
        />
      );
    case "review":
    case "managerCheckout": {
      const target = tiers.find((t) => t.id === page.tierId);
      if (!target || !signedIn) return null;
      const inManager = page.kind === "managerCheckout";
      const mode: CheckoutMode =
        inManager && managerMode(subscription) === "notSubscribed"
          ? { kind: "initialJoin" }
          : current
            ? { kind: "switching", current }
            : { kind: "initialJoin" };
      return (
        <CheckoutStep
          clubId={clubId}
          target={target}
          mode={mode}
          timing="IMMEDIATE"
          currentPeriodEnd={subscription?.currentPeriodEnd}
          returnUrl={
            context.kind === "event"
              ? `${window.location.origin}${context.returnUrl}`
              : `${window.location.origin}${returnBase}?tiers=${inManager ? "1" : "return"}`
          }
          finishing={!inManager && flow.finishing}
          onBusyChange={flow.setStepBusy}
          onCompleted={(outcome) => (inManager ? void manager.onManagerCheckoutCompleted(outcome, target) : join.onCheckoutCompleted(outcome))}
          onBanned={flow.showRemoved}
        />
      );
    }
    case "manager":
      return (
        <ManagerView
          club={club}
          isAdmin={flow.isAdmin}
          isOwner={viewer.isOwner}
          isParticipating={viewer.currentUserStatus === "PARTICIPATING"}
          tiers={tiers}
          loadState={signedIn ? flow.loadState : "failed"}
          subscription={subscription}
          pendingPriceChange={data?.pendingPriceChange ?? null}
          selectedTierId={flow.selectedTierId}
          error={error}
          notice={flow.notice}
          busy={flow.managerBusy}
          onSelect={flow.setSelectedTierId}
          onAdminOnly={() => flow.setAdminOnlyAlert(true)}
          onRetryLoad={() => {
            if (signedIn) void flow.load().then(flow.primeSelection);
          }}
          onCta={(cta) => void manager.onManagerCta(cta)}
          onLeave={() => flow.setConfirmLeave(true)}
          onRetryPayment={() => void manager.onRetryPayment()}
          onUpdateCard={() => void manager.onUpdateCard()}
        />
      );
    case "updateCard":
      return (
        <div className="flex flex-col gap-4">
          <StripeCheckout
            stripePromise={page.promise}
            clientSecret={page.sheet.clientSecret}
            returnUrl={`${window.location.origin}${returnBase}?tiers=1`}
            totalAmount={0}
            currencySymbol="€"
            payLabel="Save card"
            onSuccess={() => void manager.onCardSaved()}
            onCancel={nav.back}
          />
          <p className="text-center text-xs text-fg-faint">
            Secured by <span className="font-semibold text-fg-muted">Stripe</span>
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
          onAccept={() => manager.resolvePriceChange("accept")}
          onDecline={() => manager.resolvePriceChange("decline")}
          onDone={manager.afterPriceChange}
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
      return <LeavePage club={club} busy={busy} onLeave={() => void join.leaveOrCancel("leave")} />;
    case "cancelRequest":
      return <CancelRequestPage club={club} busy={busy} onCancel={() => void join.leaveOrCancel("cancel")} />;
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
          onRetry={() => void join.retryClubCheck()}
        />
      );
  }
}
