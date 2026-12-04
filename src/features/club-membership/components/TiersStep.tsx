"use client";

import type { ClubSubscription } from "~/lib/api/types";
import type { MembershipPriceChange, MembershipTier } from "~/lib/app-api/types/clubs";
import { currentTier, hasOngoingPriceChange, isFirstJoin, isPastDue, rowBadge } from "../logic/subscription";
import {
  currentTierCounts,
  highlightedTierId,
  offeredTiers,
  selectedTier,
  showAdminOnlyNotice,
  tiersHeader,
  tiersPageBar,
} from "../logic/tiers-page";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { EmptyState } from "~/components/ui/EmptyState";
import { Icon } from "~/components/ui/Icon";
import { RichText } from "~/components/ui/RichText";
import { PageHeader, SheetFooter } from "~/components/ui/PageHeader";
import { type PublicClub, TierRow, TierRowSkeleton } from "./parts";

export type TiersLoadState = "loading" | "loaded" | "failed";

/**
 * Pick a membership tier (iOS MembershipTiersPage): a step of the club sheet, and of the event
 * gate when an event is for members on certain tiers.
 */
export function TiersStep({
  club,
  tiers,
  loadState,
  subscription,
  pendingPriceChange,
  allowedTierIds,
  selectedTierId,
  message,
  error,
  busy,
  onSelect,
  onAdminOnly,
  onRetry,
  onReviewPriceChange,
  onFixPayment,
  onContinueCurrent,
  onJoinFree,
  onReview,
}: {
  club: PublicClub;
  tiers: MembershipTier[];
  loadState: TiersLoadState;
  subscription: ClubSubscription | null;
  pendingPriceChange: MembershipPriceChange | null;
  allowedTierIds: ReadonlySet<string> | null;
  selectedTierId: string | null;
  message: string | null;
  error: string | null;
  busy: boolean;
  onSelect: (tierId: string) => void;
  onAdminOnly: () => void;
  onRetry: () => void;
  onReviewPriceChange: () => void;
  onFixPayment: () => void;
  onContinueCurrent: () => void;
  onJoinFree: (tier: MembershipTier) => void;
  onReview: (tier: MembershipTier) => void;
}) {
  if (loadState === "loading") {
    return (
      <div className="flex flex-col gap-3" aria-busy>
        <span className="sr-only" role="status">
          Loading the tiers
        </span>
        {[0, 1, 2].map((i) => (
          <TierRowSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (loadState === "failed" && tiers.length === 0) {
    return (
      <EmptyState
        icon="exclamation-triangle"
        title="Couldn't load the tiers"
        message="Check your connection and try again."
        action={
          <Button variant="secondary" size="md" loading={busy} onClick={onRetry}>
            <Icon name="arrow-path" className="h-4 w-4" strokeWidth={2} />
            Try again
          </Button>
        }
      />
    );
  }

  if (tiers.length === 0) {
    return (
      <EmptyState
        icon="rectangle-stack"
        title="No membership tiers"
        message="This club has not set up any membership tiers yet."
      />
    );
  }

  const offered = offeredTiers(tiers, allowedTierIds);
  const current = currentTier(tiers, subscription);
  const counts = currentTierCounts(allowedTierIds, current, offered);
  const picked = selectedTier(selectedTierId, current, offered);
  const highlighted = highlightedTierId(selectedTierId, current);
  const priceChange = hasOngoingPriceChange(subscription, pendingPriceChange);
  const pastDue = isPastDue(subscription);
  const header = tiersHeader({ isEventGate: allowedTierIds !== null, clubTitle: club.title, current, currentTierCounts: counts });
  const bar = tiersPageBar({
    hasOngoingPriceChange: priceChange,
    isPastDue: pastDue,
    currentTierCounts: counts,
    selected: picked,
    isFirstJoin: isFirstJoin(subscription),
  });

  return (
    <div className="flex flex-col gap-3">
      <div className="mb-1">
        <PageHeader title={header.title} subtitle={header.subtitle} />
      </div>

      {priceChange ? (
        <Banner tone="warning" live={false}>
          <RichText
            text={`The price of your **${subscription?.tierName ?? "current"}** tier is changing. Accept or decline the new price before you switch tiers.`}
          />
        </Banner>
      ) : pastDue ? (
        <Banner tone="error" live={false}>
          We couldn&apos;t charge your card for your membership. Fix the payment before you switch tiers.
        </Banner>
      ) : null}
      {message && (
        <Banner tone="info">
          <RichText text={message} />
        </Banner>
      )}

      <div className="flex flex-col gap-3" role="group" aria-label="Membership tiers">
        {offered.map((tier) => (
          <TierRow
            key={tier.id}
            tier={tier}
            selected={highlighted === tier.id}
            badge={rowBadge(tier.id, subscription, "join")}
            onSelect={() => (tier.isPickable ? onSelect(tier.id) : onAdminOnly())}
          />
        ))}
      </div>

      {showAdminOnlyNotice(offered, counts) && (
        <Banner tone="neutral" icon="lock-closed" live={false}>
          <RichText text={`These tiers are given out by the club's admins. Ask an admin of **${club.title}** to add you.`} />
        </Banner>
      )}
      {error && <Banner tone="error">{error}</Banner>}

      <SheetFooter>
        {bar.kind === "reviewPriceChange" && (
          <Button size="lg" fullWidth onClick={onReviewPriceChange}>
            Review Price Change
          </Button>
        )}
        {bar.kind === "fixPayment" && (
          <Button size="lg" fullWidth onClick={onFixPayment}>
            Fix Payment
          </Button>
        )}
        {bar.kind === "continueCurrent" && (
          <Button size="lg" fullWidth loading={busy} loadingLabel="Checking your membership…" onClick={onContinueCurrent}>
            Continue
          </Button>
        )}
        {bar.kind === "joinFree" && (
          <Button size="lg" fullWidth loading={busy} loadingLabel="Joining…" onClick={() => onJoinFree(bar.tier)}>
            Join for Free
          </Button>
        )}
        {bar.kind === "review" && (
          <Button size="lg" fullWidth disabled={busy} onClick={() => onReview(bar.tier)}>
            {bar.label}
          </Button>
        )}
        {bar.kind === "chooseTier" && (
          <Button size="lg" fullWidth disabled>
            Choose a Tier
          </Button>
        )}
      </SheetFooter>
    </div>
  );
}
