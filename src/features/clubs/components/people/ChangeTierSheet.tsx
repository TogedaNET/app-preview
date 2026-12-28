"use client";

import { useState } from "react";
import { Button } from "~/components/ui/Button";
import { EmptyState } from "~/components/ui/EmptyState";
import { Icon } from "~/components/ui/Icon";
import { Sheet } from "~/components/ui/Sheet";
import { TierRow } from "~/features/club-membership/components/parts";
import type { ClubTier } from "~/lib/api/types";
import type { ClubMemberRow } from "~/lib/app-api/types/clubs";
import { assignableTiers, canSaveTier, tierSheetState } from "../../logic/people";

/**
 * Change Tier (iOS `ChangeMemberTierSheet`): the club's tiers with the member's own selected, and a
 * Save that only an owner ever sees.
 *
 * **Only free tiers can be assigned** (SPEC rule 16): a paid row is dimmed, carries "Owner can't
 * assign" and selects nothing — pressing it flashes the pill instead, which is iOS's warning haptic
 * translated into the only feedback the web has. The route enforces the same rule, because a dimmed
 * button is not a gate.
 *
 * A member who is **already on a paid tier** makes the whole sheet read-only (rule 17): their tier is
 * theirs to change, not the owner's.
 *
 * There is no loading state: the tiers arrive with the page, which already read the club
 * (SPEC D2). iOS loads them in the sheet and falls back to `club.tiers` anyway.
 */
export function ChangeTierSheet({
  row,
  tiers,
  saving,
  failure,
  onSave,
  onClose,
}: {
  row: ClubMemberRow;
  tiers: readonly ClubTier[];
  saving: boolean;
  /** What a refused save said, under the list (`ChangeMemberTierViewModel.errorBanner`). */
  failure?: string | null;
  onSave: (tier: ClubTier) => void;
  onClose: () => void;
}) {
  const state = tierSheetState(row, tiers);
  const [picked, setPicked] = useState<string | null>(row.tierId ?? null);
  const [flashing, setFlashing] = useState<string | null>(null);
  const name = `${row.firstName} ${row.lastName}`.trim();
  const canSave = canSaveTier(picked, state, row.tierId);
  const free = new Set(assignableTiers(state.tiers).map((tier) => tier.id));

  function pick(tier: ClubTier) {
    if (state.readOnly) return;
    if (free.has(tier.id)) {
      setPicked(tier.id);
      return;
    }
    // iOS flashes the pill and plays a warning haptic; the flash is what the web has.
    setFlashing(tier.id);
    setTimeout(() => setFlashing((current) => (current === tier.id ? null : current)), 200);
  }

  return (
    <Sheet
      title="Change Tier"
      onClose={onClose}
      busy={saving}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button variant="secondary" fullWidth onClick={onClose} softDisabled={saving}>
            Cancel
          </Button>
          {!state.readOnly && state.tiers.length > 0 && (
            <Button
              fullWidth
              loading={saving}
              loadingLabel="Saving…"
              softDisabled={!canSave}
              onClick={() => {
                const tier = state.tiers.find((candidate) => candidate.id === picked);
                if (canSave && tier) onSave(tier);
              }}
            >
              Save
            </Button>
          )}
        </div>
      }
    >
      {state.tiers.length === 0 ? (
        <EmptyState
          icon="ticket"
          title="No membership tiers"
          message="This club has not set up any membership tiers yet."
        />
      ) : (
        <div className="space-y-4">
          <div>
            <p className="text-sm text-fg-muted">{state.heading}</p>
            <p className="text-lg font-semibold text-fg">{name}</p>
            {state.note && <p className="mt-1.5 text-xs text-fg-muted">{state.note}</p>}
          </div>

          {state.lock && (
            <p className="flex items-start gap-2.5 rounded-xl border border-hairline bg-glass px-3.5 py-3 text-xs text-fg-muted">
              <Icon name="lock-closed" className="mt-px h-4 w-4 shrink-0" />
              {state.lock}
            </p>
          )}

          <ul className="space-y-3">
            {state.tiers.map((tier) => {
              const selected = picked === tier.id;
              const pickable = !state.readOnly && free.has(tier.id);
              return (
                <li key={tier.id}>
                  <TierRow
                    tier={tier}
                    selected={selected}
                    dimmed={state.readOnly ? !selected : !pickable}
                    selectable={pickable}
                    onSelect={state.readOnly || saving ? undefined : () => pick(tier)}
                  />
                  {/* iOS lays this over the row's top-right corner, where the web's price pill
                      already sits; under the row it says the same thing without covering it. */}
                  {!state.readOnly && !free.has(tier.id) && (
                    <span
                      className={`mt-1.5 ml-1 inline-flex items-center rounded-full border border-hairline-strong bg-glass px-2.5 py-1 text-xs font-semibold text-fg-muted motion-safe:transition-transform motion-safe:duration-150 ${
                        flashing === tier.id ? "scale-110" : "scale-100"
                      }`}
                    >
                      Owner can&apos;t assign
                    </span>
                  )}
                </li>
              );
            })}
          </ul>

          {failure && (
            <p role="alert" className="text-xs font-semibold text-red-400">
              {failure}
            </p>
          )}
        </div>
      )}
    </Sheet>
  );
}
