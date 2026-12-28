"use client";

import Link from "next/link";
import { Fragment, type KeyboardEvent, type ReactNode, type Ref, useEffect, useId, useRef, useState } from "react";
import { Icon, type IconName } from "./Icon";
import { nextMenuIndex } from "./menu-keys";

/**
 * A row: a link, or an action. A disabled action keeps its place in the list and stays reachable by
 * keyboard — it just does nothing — so the rows never move between one menu and the next.
 */
export type MenuItem = {
  label: string;
  icon?: IconName;
  /** Red, for a row that destroys something (iOS `Button(role: .destructive)`). */
  tone?: "danger";
} & ({ href: string } | { onSelect: () => void; disabled?: boolean });

/** What the trigger button must spread on itself. */
export type MenuTriggerProps = {
  ref: Ref<HTMLButtonElement>;
  id: string;
  type: "button";
  "aria-haspopup": "menu";
  "aria-expanded": boolean;
  "aria-controls": string | undefined;
  onClick: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void;
};

type Side = "top" | "bottom" | "right";
type Align = "start" | "center" | "end";

const SIDE: Record<Side, string> = {
  top: "bottom-full mb-2 origin-bottom",
  bottom: "top-full mt-2 origin-top",
  right: "left-full ml-2 origin-left",
};

const ALIGN: Record<Side, Record<Align, string>> = {
  top: { start: "left-0", center: "left-1/2 -translate-x-1/2", end: "right-0" },
  bottom: { start: "left-0", center: "left-1/2 -translate-x-1/2", end: "right-0" },
  right: { start: "top-0", center: "top-1/2 -translate-y-1/2", end: "bottom-0" },
};

const ITEM =
  "flex h-13 w-full items-center gap-3 px-3 text-left text-sm font-semibold transition-colors hover:bg-fill focus-visible:bg-fill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus";

const TONE = { default: "text-fg", danger: "text-red-400" } as const;

/**
 * A button that opens a list of choices (iOS `Menu` and `contextMenu`; WAI-ARIA menu button).
 * Opens on click or ArrowDown/ArrowUp with focus on the first or last row; arrows, Home and End move,
 * Enter and Space choose, Escape closes and returns focus to the button, Tab and a click outside
 * close. Choosing an action returns focus to the button too, so a dialog it opens comes back to it. Placed in CSS against its wrapper, so no parent may clip it.
 */
export function Menu({
  items,
  trigger,
  side = "bottom",
  align = "start",
  className = "",
}: {
  items: readonly MenuItem[];
  trigger: (props: MenuTriggerProps) => ReactNode;
  side?: Side;
  align?: Align;
  /** For the wrapper: its size in the surrounding layout. */
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const startAt = useRef<"first" | "last">("first");
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLElement | null)[]>([]);
  const triggerId = useId();
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    itemRefs.current[startAt.current === "last" ? items.length - 1 : 0]?.focus();
    const onPointerDown = (e: PointerEvent) => {
      if (e.target instanceof Node && wrapperRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, items.length]);

  function onMenuKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (e.key === "Tab") {
      setOpen(false);
      return;
    }
    // Links don't answer Space on their own; menu rows do.
    if (e.key === " " && e.target instanceof HTMLElement) {
      e.preventDefault();
      e.target.click();
      return;
    }
    const current = itemRefs.current.findIndex((el) => el !== null && el === document.activeElement);
    const next = nextMenuIndex(e.key, current, items.length);
    if (next !== null) {
      e.preventDefault();
      itemRefs.current[next]?.focus();
    }
  }

  const triggerProps: MenuTriggerProps = {
    ref: triggerRef,
    id: triggerId,
    type: "button",
    "aria-haspopup": "menu",
    "aria-expanded": open,
    "aria-controls": open ? menuId : undefined,
    onClick: () => {
      startAt.current = "first";
      setOpen((o) => !o);
    },
    onKeyDown: (e) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      startAt.current = e.key === "ArrowUp" ? "last" : "first";
      setOpen(true);
    },
  };

  return (
    <div ref={wrapperRef} className={`relative ${className}`}>
      {trigger(triggerProps)}
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-labelledby={triggerId}
          onKeyDown={onMenuKeyDown}
          className={`absolute z-50 w-57.5 overflow-hidden rounded-2xl border border-hairline bg-surface/95 backdrop-blur-xl motion-safe:animate-menu-in ${SIDE[side]} ${ALIGN[side][align]}`}
        >
          {items.map((item, i) => {
            const tone = TONE[item.tone ?? "default"];
            const content = (
              <>
                {item.icon && (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fill">
                    <Icon name={item.icon} className="h-4 w-4" strokeWidth={2} />
                  </span>
                )}
                <span className="truncate">{item.label}</span>
              </>
            );
            const setRef = (el: HTMLElement | null) => {
              itemRefs.current[i] = el;
            };
            return (
              <Fragment key={item.label}>
                {i > 0 && <div role="separator" className="ml-14 h-px bg-hairline" />}
                {"href" in item ? (
                  <Link ref={setRef} href={item.href} role="menuitem" tabIndex={-1} className={`${ITEM} ${tone}`} onClick={() => setOpen(false)}>
                    {content}
                  </Link>
                ) : (
                  <button
                    ref={setRef}
                    type="button"
                    role="menuitem"
                    tabIndex={-1}
                    aria-disabled={item.disabled ?? undefined}
                    className={`${ITEM} ${item.disabled ? "text-fg-ghost hover:bg-transparent" : tone}`}
                    onClick={() => {
                      if (item.disabled) return;
                      setOpen(false);
                      // The row is about to unmount, so a dialog the action opens would have nothing
                      // to give focus back to. Hand it to the button first.
                      triggerRef.current?.focus();
                      item.onSelect();
                    }}
                  >
                    {content}
                  </button>
                )}
              </Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}
