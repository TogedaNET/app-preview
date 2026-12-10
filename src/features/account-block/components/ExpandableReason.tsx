"use client";

import { useState } from "react";
import { reasonNeedsToggle } from "../logic/countdown";

/**
 * iOS's `collapsedLineLimit` of 6 (`BlockedDeviceView.swift:299`), written out rather than built
 * from `REASON_CLAMP_LINES`: Tailwind generates only the classes it can see in the source, so an
 * interpolated name would silently not exist.
 */
const CLAMP = "line-clamp-6";

/**
 * The block reason, which holds the moderator's whole email, so it reads as body copy and collapses
 * behind "Show more" once it runs long — iOS `ExpandableReasonText`
 * (`Components/Sheets/BlockedDeviceView.swift:293-325`), with its 6-line clamp and its
 * 320-character threshold.
 */
export function ExpandableReason({ reason }: { reason: string }) {
  const [expanded, setExpanded] = useState(false);
  const canToggle = reasonNeedsToggle(reason);

  return (
    <div className="flex flex-col gap-2">
      {/* whitespace-pre-line: the reason arrives with the email's own paragraph breaks. */}
      <p className={`text-sm whitespace-pre-line text-fg-body ${expanded || !canToggle ? "" : CLAMP}`}>{reason}</p>
      {canToggle && (
        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          aria-expanded={expanded}
          className="self-start rounded-md text-xs font-semibold text-fg hover:text-fg-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}
