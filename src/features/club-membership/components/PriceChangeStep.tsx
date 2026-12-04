"use client";

import { useEffect, useState } from "react";
import type { MembershipPriceChange, MembershipTier } from "~/lib/app-api/types/clubs";
import { formatDeadline } from "~/lib/format/dates";
import { formatTierPrice } from "../logic/tier-format";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { ConfirmDialog } from "~/components/ui/ConfirmDialog";
import { Icon } from "~/components/ui/Icon";
import { RichText } from "~/components/ui/RichText";
import { SuccessCheck } from "~/components/ui/SuccessCheck";
import { type PublicClub, TierRow } from "./parts";
import { SheetFooter } from "~/components/ui/PageHeader";

/** Accept or decline a tier's new price (iOS TierPriceChangeView). It can't be swiped away: skip asks first. */
export function PriceChangeStep({
  club,
  tier,
  change,
  onAccept,
  onDecline,
  onDone,
}: {
  club: PublicClub;
  tier: MembershipTier | null;
  change: MembershipPriceChange;
  /** Resolve true when it went through. */
  onAccept: () => Promise<boolean>;
  onDecline: () => Promise<boolean>;
  /** Back to where the step was opened from (after accept, decline or skip). */
  onDone: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [confirm, setConfirm] = useState<null | "skip" | "decline">(null);
  const [succeeded, setSucceeded] = useState(false);

  useEffect(() => {
    if (!succeeded) return;
    const id = setTimeout(onDone, 1400);
    return () => clearTimeout(id);
  }, [succeeded, onDone]);

  async function accept() {
    setError(null);
    setAccepting(true);
    const ok = await onAccept();
    setAccepting(false);
    if (ok) setSucceeded(true);
    else setError("Couldn't accept the new price. Please try again.");
  }

  async function decline() {
    setConfirm(null);
    setError(null);
    setDeclining(true);
    const ok = await onDecline();
    setDeclining(false);
    if (ok) onDone();
    else setError("Couldn't decline the price change. Please try again.");
  }

  if (succeeded) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 py-12 text-center">
        <SuccessCheck />
        <h3 className="text-xl font-semibold text-fg">You&apos;re all set</h3>
        <p className="text-sm text-fg-muted">Your subscription continues at the new price.</p>
      </div>
    );
  }

  const busy = accepting || declining;
  return (
    <div className="relative flex flex-col gap-4">
      <button
        type="button"
        onClick={() => setConfirm("skip")}
        disabled={busy}
        aria-label="Skip for now"
        className="absolute -top-1 right-0 flex h-9 w-9 items-center justify-center rounded-full border border-hairline-strong bg-glass text-fg hover:bg-fill-strong disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        <Icon name="x-mark" className="h-4 w-4" strokeWidth={2} />
      </button>
      <div className="flex flex-col items-center gap-3 pt-2 text-center">
        {club.image ? (
          <img src={club.image} alt="" width={72} height={72} className="h-18 w-18 rounded-2xl border border-hairline object-cover" />
        ) : (
          <span className="h-18 w-18 rounded-2xl bg-fill-strong" aria-hidden />
        )}
        <div>
          <h3 className="text-xl font-semibold text-fg">Price update</h3>
          <p className="text-sm text-fg-muted">{club.title}</p>
        </div>
      </div>
      {tier ? (
        <TierRow tier={tier} selected hidePricePill />
      ) : (
        <span className="mx-auto rounded-full border border-fg/20 bg-fill-strong px-3.5 py-1.5 text-sm font-semibold text-fg">
          {change.tierName}
        </span>
      )}
      <Banner tone="neutral" live={false}>
        <RichText
          text={`The club owner is changing the price of the **${change.tierName}** tier. You have until **${formatDeadline(change.priceChangeDeadline)}** to accept the new price. If it expires, you'll lose your tier once your current subscription ends and you'll no longer be a member of the club. To switch to a different tier, accept or decline this change first.`}
        />
      </Banner>
      <Card className="flex items-center px-4 py-4.5">
        <div className="flex-1 text-center">
          <p className="text-xs text-fg-muted">Current</p>
          <p className="mt-1 text-sm font-semibold text-fg-muted line-through">
            {formatTierPrice(change.oldPrice, change.currencyCode)}/mo
          </p>
        </div>
        <Icon name="arrow-right" className="h-4 w-4 text-fg-muted" strokeWidth={2} />
        <div className="flex-1 text-center">
          <p className="text-xs text-fg-muted">New price</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-fg">
            {formatTierPrice(change.newPrice, change.currencyCode)}/mo
          </p>
        </div>
      </Card>
      {error && <Banner tone="error">{error}</Banner>}
      <SheetFooter>
        <Button size="lg" fullWidth loading={accepting} loadingLabel="Processing…" disabled={busy} onClick={() => void accept()}>
          Accept new price
        </Button>
        <Button variant="ghost" size="md" fullWidth loading={declining} disabled={busy} onClick={() => setConfirm("decline")} className="text-red-400 hover:text-red-300">
          Decline
        </Button>
      </SheetFooter>

      {confirm === "skip" && (
        <ConfirmDialog
          title="Skip for now?"
          message={`If you ignore this, you'll no longer be a member of ${club.title} once the price change takes effect. You can also switch to a different tier before then.`}
          confirmLabel="Skip"
          cancelLabel="Cancel"
          destructive
          onConfirm={() => {
            setConfirm(null);
            onDone();
          }}
          onCancel={() => setConfirm(null)}
        />
      )}
      {confirm === "decline" && (
        <ConfirmDialog
          title="Decline price change?"
          message={`If you decline, your subscription ends and you'll no longer be a member of ${club.title}. You can switch to a different tier instead.`}
          confirmLabel="Decline anyway"
          cancelLabel="Cancel"
          destructive
          onConfirm={() => void decline()}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
