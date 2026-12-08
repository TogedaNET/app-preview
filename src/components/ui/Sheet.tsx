"use client";

import { type ReactNode, type RefObject, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icon";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Nested sheets (a dialog over a sheet) share one scroll lock; the last one opened is on top.
let scrollLocks = 0;
const openSheets: symbol[] = [];
function lockScroll() {
  if (scrollLocks++ === 0) document.body.style.overflow = "hidden";
}
function unlockScroll() {
  if (--scrollLocks <= 0) {
    scrollLocks = 0;
    document.body.style.overflow = "";
  }
}

/**
 * The dialog itself, without a header: portal, backdrop, panel, focus trap, scroll lock and Escape.
 * A bottom sheet below `sm`, a centred dialog from `sm`. Escape and the backdrop close it unless
 * `dismissible` is false or it's `busy`. Focus moves in on open, is trapped inside, and returns to
 * whatever had it before. Keys are handled on the panel itself, so a dialog opened on top (sign-in, a
 * confirmation) keeps its own. A flow whose parts each draw their own header (the event join sheet)
 * keeps one frame mounted and swaps what's inside.
 */
export function SheetFrame({
  labelledBy,
  onClose,
  dismissible = true,
  busy = false,
  initialFocus,
  children,
  size = "md",
  suspended = false,
  role = "dialog",
  describedBy,
}: {
  /** The id of the title the header renders. */
  labelledBy: string;
  onClose: () => void;
  dismissible?: boolean;
  /** An action is running: close, Escape and the backdrop do nothing. */
  busy?: boolean;
  initialFocus?: RefObject<HTMLElement | null>;
  children: ReactNode;
  /** "full" is an edge-to-edge surface with no chrome of its own (the image viewer). */
  size?: "sm" | "md" | "full";
  /** Another dialog (sign-in) is open on top: this one can't be focused and ignores keys. */
  suspended?: boolean;
  /** "alertdialog" for confirmations that need an answer. */
  role?: "dialog" | "alertdialog";
  /** The id of the text that explains the dialog (read after the title). */
  describedBy?: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const canClose = dismissible && !busy;

  // Kept in refs so the document listeners always see the latest props.
  const canCloseRef = useRef(canClose);
  canCloseRef.current = canClose;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const suspendedRef = useRef(suspended);
  suspendedRef.current = suspended;

  useEffect(() => {
    if (!mounted) return;
    const id = Symbol("sheet");
    openSheets.push(id);
    const isTop = () => openSheets[openSheets.length - 1] === id;
    // Focus that falls to the page (its element was removed, e.g. a finished payment form)
    // comes back to the top sheet, and Escape still closes it.
    const lost = () => document.activeElement === document.body || document.activeElement === null;
    const observer = new MutationObserver(() => {
      if (isTop() && lost() && !suspendedRef.current) panelRef.current?.focus();
    });
    const onDocumentKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isTop() && lost() && canCloseRef.current && !suspendedRef.current) onCloseRef.current();
    };
    document.addEventListener("keydown", onDocumentKey);
    if (panelRef.current) observer.observe(panelRef.current, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      document.removeEventListener("keydown", onDocumentKey);
      const index = openSheets.indexOf(id);
      if (index >= 0) openSheets.splice(index, 1);
    };
  }, [mounted]);

  useEffect(() => {
    setMounted(true);
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    lockScroll();
    return () => {
      unlockScroll();
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  // Back from a dialog on top (sign-in): focus returns into this sheet.
  useEffect(() => {
    if (!mounted || suspended) return;
    const active = document.activeElement;
    if (!active || active === document.body || !panelRef.current?.contains(active)) panelRef.current?.focus();
    // Only when it stops being suspended.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suspended]);

  // Once the panel is in the page, move focus into it (once, on open).
  useEffect(() => {
    if (!mounted) return;
    const frame = requestAnimationFrame(() => {
      const target =
        initialFocus?.current ??
        panelRef.current?.querySelector<HTMLElement>("[data-autofocus]") ??
        panelRef.current;
      target?.focus();
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.stopPropagation();
      if (canClose) onClose();
      return;
    }
    if (e.key !== "Tab" || !panelRef.current) return;
    const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => el.offsetParent !== null || el === document.activeElement,
    );
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) {
      e.preventDefault();
      return;
    }
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  if (!mounted) return null;

  return createPortal(
    <div
      inert={suspended || undefined}
      className={`fixed inset-0 z-9999 flex items-end justify-center sm:items-center ${size === "full" ? "" : "sm:p-4"}`}
    >
      <div
        aria-hidden
        className="absolute inset-0 bg-scrim/70 backdrop-blur-sm motion-safe:transition-opacity motion-safe:starting:opacity-0"
        onClick={canClose ? onClose : undefined}
      />
      <div
        ref={panelRef}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        aria-busy={busy || undefined}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className={
          size === "full"
            ? "relative z-10 flex h-[100dvh] w-full flex-col overflow-hidden bg-scrim/80 text-fg outline-none [color-scheme:dark] motion-safe:transition-opacity motion-safe:duration-200 motion-safe:starting:opacity-0"
            : `relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-hairline bg-surface text-fg outline-none [color-scheme:dark] sm:max-h-[88dvh] sm:rounded-3xl motion-safe:transition-all motion-safe:duration-200 motion-safe:starting:translate-y-8 motion-safe:starting:opacity-0 sm:motion-safe:starting:translate-y-0 sm:motion-safe:starting:scale-95 ${size === "sm" ? "sm:max-w-sm" : "sm:max-w-md"}`
        }
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** The sheet's header: the mobile drag handle, round back and close buttons, the title and the progress bar. */
export function SheetHeader({
  titleId,
  title,
  hideTitle = false,
  onClose,
  onBack,
  progress,
  dismissible = true,
  busy = false,
}: {
  titleId: string;
  title: string;
  /** Keeps the title for screen readers only (compact one-page sheets). */
  hideTitle?: boolean;
  onClose: () => void;
  onBack?: (() => void) | null;
  progress?: { step: number; count: number } | null;
  dismissible?: boolean;
  /** An action is running: back and close are disabled. */
  busy?: boolean;
}) {
  return (
    <div className="shrink-0 px-5 pt-3 sm:pt-4">
      <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-fg/20 sm:hidden" />
      <div className="flex min-h-10 items-center gap-2">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            disabled={busy}
            aria-label="Back"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-fill-strong text-fg transition-colors hover:bg-fill-strong-hover disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <Icon name="chevron-left" className="h-4.5 w-4.5" strokeWidth={2} />
          </button>
        ) : (
          <span className="h-10 w-10 shrink-0" aria-hidden />
        )}
        <h2
          id={titleId}
          className={hideTitle ? "sr-only" : "min-w-0 flex-1 truncate text-center text-base font-semibold text-fg"}
        >
          {title}
        </h2>
        {hideTitle && <span className="flex-1" aria-hidden />}
        {dismissible ? (
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-fill-strong text-fg transition-colors hover:bg-fill-strong-hover disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <Icon name="x-mark" className="h-4.5 w-4.5" strokeWidth={2} />
          </button>
        ) : (
          <span className="h-10 w-10 shrink-0" aria-hidden />
        )}
      </div>
      {progress && (
        <div
          role="progressbar"
          aria-label="Progress"
          aria-valuemin={1}
          aria-valuemax={progress.count}
          aria-valuenow={progress.step}
          aria-valuetext={`Step ${progress.step} of ${progress.count}`}
          className="mt-3 h-1 overflow-hidden rounded-full bg-fill-strong"
        >
          <div
            className="h-full rounded-full bg-primary motion-safe:transition-[width] motion-safe:duration-300"
            style={{ width: `${(progress.step / progress.count) * 100}%` }}
          />
        </div>
      )}
    </div>
  );
}

/** The scrolling body under the header. */
export function SheetBody({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-4 pb-5 [scrollbar-color:rgb(255_255_255/0.2)_transparent] [scrollbar-width:thin]">
      {children}
    </div>
  );
}

/**
 * A frame with its header, body and an optional pinned footer: what most dialogs need.
 * Back and close are disabled while `busy`.
 */
export function Sheet({
  title,
  hideTitle = false,
  onClose,
  onBack,
  progress,
  dismissible = true,
  busy = false,
  footer,
  initialFocus,
  children,
  size = "md",
  suspended = false,
  role = "dialog",
  describedBy,
}: {
  title: string;
  /** Keeps the title for screen readers only (compact one-page sheets). */
  hideTitle?: boolean;
  onClose: () => void;
  onBack?: (() => void) | null;
  progress?: { step: number; count: number } | null;
  dismissible?: boolean;
  /** An action is running: back, close, Escape and the backdrop do nothing. */
  busy?: boolean;
  footer?: ReactNode;
  initialFocus?: RefObject<HTMLElement | null>;
  children: ReactNode;
  /** "full" is an edge-to-edge surface with no chrome of its own (the image viewer). */
  size?: "sm" | "md" | "full";
  /** Another dialog (sign-in) is open on top: this one can't be focused and ignores keys. */
  suspended?: boolean;
  /** "alertdialog" for confirmations that need an answer. */
  role?: "dialog" | "alertdialog";
  /** The id of the text that explains the dialog (read after the title). */
  describedBy?: string;
}) {
  const titleId = useId();
  return (
    <SheetFrame
      labelledBy={titleId}
      onClose={onClose}
      dismissible={dismissible}
      busy={busy}
      initialFocus={initialFocus}
      size={size}
      suspended={suspended}
      role={role}
      describedBy={describedBy}
    >
      <SheetHeader
        titleId={titleId}
        title={title}
        hideTitle={hideTitle}
        onClose={onClose}
        onBack={onBack}
        progress={progress}
        dismissible={dismissible}
        busy={busy}
      />
      <SheetBody>{children}</SheetBody>
      {footer && (
        <div className="shrink-0 border-t border-hairline px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5">
          {footer}
        </div>
      )}
    </SheetFrame>
  );
}
