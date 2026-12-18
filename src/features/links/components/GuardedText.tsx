"use client";

import { useState } from "react";
import type { TextSegment } from "../logic/description";
import { OFF_PLATFORM_SIGN } from "../logic/off-platform";
import { OffPlatformLinkSheet } from "./OffPlatformLinkSheet";

type Flagged = Extract<TextSegment, { kind: "flagged" }>;

/**
 * User-written text with its links: an ordinary one opens in a new tab, a flagged one opens the
 * warning sheet instead (iOS `offPlatformLinkGuard`). The segments are decided on the server, so
 * nothing here decides what is safe.
 */
export function GuardedText({ segments }: { segments: readonly TextSegment[] }) {
  const [warning, setWarning] = useState<Flagged | null>(null);
  return (
    <>
      {segments.map((segment, index) => {
        if (segment.kind === "text") return segment.text;
        if (segment.kind === "link") {
          return (
            <a
              key={index}
              href={segment.href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="font-semibold text-fg underline underline-offset-2 hover:text-fg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              {segment.text}
            </a>
          );
        }
        return (
          <button
            key={index}
            type="button"
            onClick={() => setWarning(segment)}
            className="text-left font-semibold text-amber-300 underline underline-offset-2 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            {segment.sign && <span aria-hidden>{OFF_PLATFORM_SIGN}</span>}
            {segment.text}
          </button>
        );
      })}
      {warning && (
        <OffPlatformLinkSheet
          href={warning.href}
          domain={warning.domain}
          category={warning.category}
          onClose={() => setWarning(null)}
        />
      )}
    </>
  );
}
