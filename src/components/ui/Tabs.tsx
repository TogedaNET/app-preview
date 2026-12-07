"use client";

import { useRef } from "react";

/**
 * A segmented control over a few panels (WAI-ARIA tabs): arrow keys and Home/End move between
 * tabs, a roving tabindex means Tab enters and leaves the whole group in one step, and the
 * selected tab carries `aria-selected`.
 *
 * iOS has no equivalent — it reaches Login and Register by pushing from the intro screen. The
 * web needs both inside one dialog without a navigation (SPEC §10).
 *
 * The caller renders the panel and gives its id as `panelId`, so each tab can point at it with
 * `aria-controls`. One panel id is right here because only one panel is mounted at a time.
 */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  label,
  panelId,
}: {
  items: ReadonlyArray<{ id: T; label: string }>;
  value: T;
  onChange: (id: T) => void;
  /** Names the group for screen readers, e.g. "Sign in or register". */
  label: string;
  panelId?: string;
}) {
  const listRef = useRef<HTMLDivElement>(null);

  function move(to: number) {
    const next = items[to];
    if (!next) return;
    onChange(next.id);
    // Selection follows focus, as the pattern prescribes for tabs with no loading cost.
    listRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[to]?.focus();
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const at = items.findIndex((item) => item.id === value);
    const last = items.length - 1;
    switch (event.key) {
      case "ArrowRight":
        move(at >= last ? 0 : at + 1);
        break;
      case "ArrowLeft":
        move(at <= 0 ? last : at - 1);
        break;
      case "Home":
        move(0);
        break;
      case "End":
        move(last);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="flex gap-1 rounded-full border border-hairline bg-fill p-1"
    >
      {items.map((item) => {
        const selected = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={panelId}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.id)}
            className={`min-h-9 flex-1 rounded-full px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
              selected ? "bg-primary text-on-primary" : "text-fg-muted hover:text-fg"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
