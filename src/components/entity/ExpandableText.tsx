"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

/**
 * Long user text, clamped to a few lines with a "read more" button (iOS `ExpandableText`, used for
 * a profile bio with `lineLimit(4)` and `enableCollapse(true)`).
 *
 * The button appears only when the text really is cut off, which the browser alone can tell us, so
 * it is measured after layout and again on resize. The text is rendered as text: nothing in it is
 * turned into a link or markup, unless `children` draws it (`GuardedText`, which the server has
 * already cut into plain runs and links). `text` is still what is measured.
 */
export function ExpandableText({
  text,
  lines = 4,
  children,
}: {
  text: string;
  lines?: 2 | 3 | 4;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [clipped, setClipped] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setClipped(element.scrollHeight - element.clientHeight > 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
    // Re-measured when the text changes; `expanded` keeps the clamped element's own height.
  }, [text]);

  const CLAMP = { 2: "line-clamp-2", 3: "line-clamp-3", 4: "line-clamp-4" } as const;

  return (
    <>
      <p
        ref={ref}
        className={`text-sm leading-relaxed whitespace-pre-line text-fg-soft ${expanded ? "" : CLAMP[lines]}`}
      >
        {children ?? text}
      </p>
      {(clipped || expanded) && (
        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          aria-expanded={expanded}
          className="mt-1 rounded-md text-sm font-semibold text-fg transition-colors hover:text-fg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          {expanded ? "read less" : "read more"}
        </button>
      )}
    </>
  );
}
