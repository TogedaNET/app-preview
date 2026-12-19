"use client";

import { useState } from "react";
import { ICON_BUTTON } from "~/components/layout/BackButton";
import { Icon } from "~/components/ui/Icon";
import type { FeedFilters, FeedKind, FilterSaveChange } from "../logic/filters";
import { hasCustomFilter } from "../logic/filters";
import { FeedFilterSheet } from "./FeedFilterSheet";

/**
 * The top bar's filter button and the sheet behind it (iOS `CustomNavBar`, the
 * `slider.horizontal.3` button). The dot says the **applied** filters of the **open** feed differ
 * from the defaults — never the sheet's draft, so opening the sheet and cancelling changes nothing
 * about it.
 *
 * The friends feed has no filters, so Home does not render this there at all (SPEC D7); iOS shows
 * the button and opens a sheet that says it does nothing.
 */
export function FeedFilterButton({
  kind,
  applied,
  onApply,
  onSaveChange,
}: {
  kind: FeedKind;
  applied: FeedFilters;
  onApply: (filters: FeedFilters) => void;
  onSaveChange: (change: FilterSaveChange) => void;
}) {
  const [open, setOpen] = useState(false);
  const set = hasCustomFilter(kind, applied);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Filters"
        className={`${ICON_BUTTON} relative`}
      >
        <Icon name="adjustments-horizontal" className="h-6 w-6" />
        {set && (
          <>
            <span
              aria-hidden
              className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-canvas"
            />
            {/* The dot is the only sign the button carries, so it is said as well as drawn. */}
            <span className="sr-only">Filters are set</span>
          </>
        )}
      </button>
      {open && (
        <FeedFilterSheet
          kind={kind}
          applied={applied}
          onApply={onApply}
          onSaveChange={onSaveChange}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
