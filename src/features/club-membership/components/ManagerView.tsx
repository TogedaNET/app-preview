"use client";

import type { ClubSubscription } from "~/lib/api/types";
import type { MembershipPriceChange, MembershipTier } from "~/lib/app-api/types/clubs";
import { formatDeadline } from "~/lib/format/dates";
import {
  hasBottomContent,
  type ManagerCta,
  managerCta,
  managerIsPastDue,
  managerMode,
  managerPriceChangeText,
  pendingBanner,
  renewalLine,
  selectedDiffersFromCurrent,
  showLeaveLink,
} from "../logic/manager";
import { currentTier, hasOngoingPriceChange, rowBadge } from "../logic/subscription";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { EmptyState } from "~/components/ui/EmptyState";
import { Icon } from "~/components/ui/Icon";
import { RichText } from "~/components/ui/RichText";
import type { PublicClub } from "./parts";
import { SheetFooter } from "~/components/ui/PageHeader";
import { TierRow, TierRowSkeleton } from "./parts";
import type { TiersLoadState } from "./TiersStep";

/** Not a real tier: what an admin's row says (ClubTiersListView.adminPseudoTier). */
const ADMIN_TIER = {
  name: "Admin",
  monthlyPrice: 0,
  colour: "#FF9500",
  discountPercentage: 0,
  isPickable: true,
  benefits: [
    { emoji: "👑", text: "Full access to every tier perk", sortOrder: 0 },
    { emoji: "🛠️", text: "Manage members and tiers", sortOrder: 1 },
    { emoji: "✨", text: "No subscription needed", sortOrder: 2 },
  ],
};

export type ManagerBusy = null | "cta" | "retry" | "card" | "leave";

/** The tier manager a member of a tier club uses (iOS ClubTiersListView). */
export function ManagerView({
  club,
  isAdmin,
  isOwner,
  isParticipating,
  tiers,
  loadState,
  subscription,
  pendingPriceChange,
  selectedTierId,
  error,
  notice,
  busy,
  onSelect,
  onAdminOnly,
  onRetryLoad,
  onCta,
  onLeave,
  onRetryPayment,
  onUpdateCard,
}: {
  club: PublicClub;
  isAdmin: boolean;
  isOwner: boolean;
  isParticipating: boolean;
  tiers: MembershipTier[];
  loadState: TiersLoadState;
  subscription: ClubSubscription | null;
  pendingPriceChange: MembershipPriceChange | null;
  selectedTierId: string | null;
  error: string | null;
  notice: string | null;
  busy: ManagerBusy;
  onSelect: (tierId: string) => void;
  onAdminOnly: () => void;
  onRetryLoad: () => void;
  onCta: (cta: ManagerCta) => void;
  onLeave: () => void;
  onRetryPayment: () => void;
  onUpdateCard: () => void;
}) {
  if (loadState === "loading") {
    return (
      <div className="flex flex-col gap-3" aria-busy>
        <span className="sr-only" role="status">
          Loading your membership
        </span>
        {[0, 1, 2, 3].map((i) => (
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
          <Button variant="secondary" size="md" onClick={onRetryLoad}>
            <Icon name="arrow-path" className="h-4 w-4" strokeWidth={2} />
            Try again
          </Button>
        }
      />
    );
  }
  if (tiers.length === 0) {
    return (
      <EmptyState icon="rectangle-stack" title="No membership tiers" message="This club has not set up any membership tiers yet." />
    );
  }

  const mode = managerMode(subscription);
  const current = currentTier(tiers, subscription);
  const leaveLink = showLeaveLink({ isAdmin, isOwner, isParticipating, mode });
  const noticeBanner = notice && <Banner tone="success">{notice}</Banner>;

  if (managerIsPastDue(isAdmin, subscription)) {
    const subscribedTier = tiers.find((t) => t.id === subscription?.tierId) ?? null;
    return (
      <div className="flex flex-col gap-3">
        {noticeBanner}
        <Banner tone="error" icon="exclamation-triangle" title="Payment failed" live={false}>
          {`We couldn't charge your card for this subscription. Retry the payment or update your card to stay a member of ${club.title}.`}
        </Banner>
        {subscribedTier && <TierRow tier={subscribedTier} />}
        {error && <p className="text-sm text-red-300" role="alert">{error}</p>}
        <SheetFooter>
          <Button size="lg" fullWidth loading={busy === "retry"} loadingLabel="Loading…" disabled={busy !== null} onClick={onRetryPayment}>
            Retry payment
          </Button>
          <Button variant="secondary" size="lg" fullWidth loading={busy === "card"} loadingLabel="Loading…" disabled={busy !== null} onClick={onUpdateCard}>
            Update card
          </Button>
          {leaveLink && <LeaveLink disabled={busy !== null} onLeave={onLeave} />}
        </SheetFooter>
      </div>
    );
  }

  const priceChange = !isAdmin && hasOngoingPriceChange(subscription, pendingPriceChange);
  const differs = selectedDiffersFromCurrent(selectedTierId, subscription?.tierId);
  const cta = managerCta({ isAdmin, mode, hasOngoingPriceChange: priceChange, selectedTierId, tiers, sub: subscription });
  const pending = !isAdmin && !priceChange ? pendingBanner(subscription, tiers, current) : null;
  const renewal = renewalLine(mode, subscription, current);
  const showBar = hasBottomContent({ isAdmin, mode, selectedDiffers: differs, leaveLink, subTierId: subscription?.tierId });

  return (
    <div className="flex flex-col gap-3">
      {noticeBanner}
      <div className="mb-1">
        {isAdmin ? (
          <>
            <p className="text-sm font-semibold text-white">{`You're an admin of ${club.title}.`}</p>
            <p className="mt-0.5 text-xs text-stone-400">Full access to all tier perks — no subscription needed.</p>
          </>
        ) : mode === "notSubscribed" ? (
          <p className="text-sm text-stone-400">Select a membership tier to join this club.</p>
        ) : mode === "activeMember" ? (
          <>
            {subscription?.tierName && (
              <p className="text-sm text-stone-400">
                You&apos;re on <span className="font-semibold text-white">{subscription.tierName}</span>
              </p>
            )}
            {renewal && <p className="mt-0.5 text-xs text-stone-400">{renewal}</p>}
          </>
        ) : null}
      </div>

      {priceChange && pendingPriceChange ? (
        <Banner tone="warning" live={false}>
          <RichText text={managerPriceChangeText(pendingPriceChange.tierName, formatDeadline(pendingPriceChange.priceChangeDeadline))} />
        </Banner>
      ) : pending ? (
        <Banner tone={pending.kind === "switch" ? "info" : "warning"} icon={pending.kind === "switch" ? "arrow-right-circle" : "clock"} live={false}>
          <RichText text={pending.text} />
        </Banner>
      ) : null}

      {isAdmin && (
        <>
          <TierRow tier={ADMIN_TIER} selected hidePricePill />
          <h3 className="mt-1 text-xs font-semibold text-stone-400">Member tiers</h3>
        </>
      )}

      <div className="flex flex-col gap-3" role="group" aria-label="Membership tiers">
        {tiers.map((tier) => (
          <TierRow
            key={tier.id}
            tier={tier}
            selected={!isAdmin && selectedTierId === tier.id}
            badge={isAdmin ? null : rowBadge(tier.id, subscription, "manager")}
            dimmed={isAdmin}
            onSelect={isAdmin ? undefined : () => (tier.isPickable ? onSelect(tier.id) : onAdminOnly())}
          />
        ))}
      </div>

      {error && <p className="mt-1 text-sm text-red-300" role="alert">{error}</p>}

      {showBar && (
        <SheetFooter>
          {priceChange && differs && (
            <p className="text-center text-xs text-stone-400">Accept or decline the pending price change before you can switch tiers.</p>
          )}
          {cta && (
            <Button
              size="lg"
              fullWidth
              loading={busy === "cta"}
              loadingLabel="Loading…"
              disabled={(cta.kind === "join" && cta.disabled) || busy !== null}
              onClick={() => onCta(cta)}
            >
              {cta.kind === "join" ? "Join" : cta.label}
            </Button>
          )}
          {leaveLink && <LeaveLink disabled={busy !== null} onLeave={onLeave} />}
        </SheetFooter>
      )}
    </div>
  );
}

function LeaveLink({ disabled, onLeave }: { disabled: boolean; onLeave: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onLeave}
      className="mx-auto rounded-lg px-3 py-1.5 text-sm font-semibold text-red-400 hover:text-red-300 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
    >
      Cancel and leave club
    </button>
  );
}
