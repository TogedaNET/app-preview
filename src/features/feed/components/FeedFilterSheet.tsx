"use client";

import { useId, useState } from "react";
import { Button } from "~/components/ui/Button";
import { SheetBody, SheetFrame } from "~/components/ui/Sheet";
import {
  applySaveChoice,
  type FeedFilters,
  type FeedKind,
  type FilterSaveChange,
  readStoredFilters,
  rememberCaption,
  resetFilters,
  toStored,
} from "../logic/filters";
import {
  CategoriesSection,
  DistanceSection,
  RememberCard,
  SortSection,
  TimeSection,
} from "./FilterSections";

/**
 * The feed's filters (iOS `AllInOneFilterView`): Cancel · "<Type> Filters" · Reset, then Sort,
 * Time (events only), Distance, Categories and "Remember these filters", with one Submit.
 *
 * Everything in here is a **draft**. Cancel, Escape and the backdrop throw it away; only Submit
 * applies it, writes or removes the remembered copy, and reports which of the two happened so the
 * page can say so. Reset clears the draft without closing and without submitting, as iOS does.
 *
 * The location is **not** in this sheet, though iOS repeats it here: 2.2's city button sits beside
 * the filter button in the same bar, and one setting with two controls is two chances to disagree
 * (SPEC D3).
 */
export function FeedFilterSheet({
  kind,
  applied,
  onApply,
  onSaveChange,
  onClose,
}: {
  kind: FeedKind;
  /** What the feed is filtered by now; the draft starts here. */
  applied: FeedFilters;
  onApply: (filters: FeedFilters) => void;
  onSaveChange: (change: FilterSaveChange) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const [draft, setDraft] = useState<FeedFilters>(applied);
  // What is in store, raw and as it was when the sheet opened: a fallback the sheet applied (an
  // expired custom range) counts as a change, which is what iOS's `==` sees too.
  const [saved] = useState(() => readStoredFilters(kind));
  const [remember, setRemember] = useState(saved !== null);

  const change = (next: Partial<FeedFilters>) => setDraft((current) => ({ ...current, ...next }));

  function submit() {
    onApply(draft);
    const result = applySaveChoice({ kind, remember, saved, filters: draft });
    onClose();
    if (result) onSaveChange(result);
  }

  return (
    <SheetFrame labelledBy={titleId} onClose={onClose}>
      <div className="shrink-0 border-b border-hairline px-3 pt-3 pb-2 sm:pt-4">
        <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-fg/20 sm:hidden" />
        <div className="flex min-h-11 items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-xl px-2 text-sm font-semibold text-fg-muted transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            Cancel
          </button>
          <h2 id={titleId} className="min-w-0 truncate text-base font-semibold text-fg">
            {kind === "events" ? "Events" : "Clubs"} Filters
          </h2>
          <button
            type="button"
            onClick={() => setDraft(resetFilters())}
            className="min-h-11 rounded-xl px-2 text-sm font-semibold text-fg-muted transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            Reset
          </button>
        </div>
      </div>

      <SheetBody>
        <div className="space-y-6">
          <SortSection kind={kind} sort={draft.sort} onChange={(sort) => change({ sort })} />
          {/* Clubs have no window: `/clubs` takes no dates, and iOS hides the section. */}
          {kind === "events" && <TimeSection filters={draft} onChange={change} />}
          <DistanceSection distance={draft.distance} onChange={(distance) => change({ distance })} />
          <CategoriesSection
            categories={draft.categories}
            onChange={(categories) => change({ categories })}
          />
          <RememberCard
            remember={remember}
            caption={rememberCaption({ remember, saved, current: toStored(draft) })}
            onChange={setRemember}
          />
        </div>
      </SheetBody>

      <div className="shrink-0 border-t border-hairline px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5">
        <Button size="lg" fullWidth onClick={submit}>
          Submit
        </Button>
      </div>
    </SheetFrame>
  );
}
