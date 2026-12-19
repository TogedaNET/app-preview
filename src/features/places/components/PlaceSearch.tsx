"use client";

import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Icon } from "~/components/ui/Icon";
import { Spinner } from "~/components/ui/Spinner";
import type { PlaceSearchMode, PlaceSuggestion, ResolvedPlace } from "~/lib/app-api/types/places";
import { usePlaceSearch } from "../hooks/usePlaceSearch";
import { highlightRanges } from "../logic/google";
import type { Point } from "../logic/place";
import { searchMessage } from "../logic/search-status";

type Props = {
  /** Cities and towns only, or venues and addresses as well. */
  mode: PlaceSearchMode;
  /** Where to rank results around, when the caller has a centre. */
  bias?: Point;
  /** The person picked a place. */
  onPick: (place: ResolvedPlace) => void;
  /** The person typed over or cleared a pick, so the caller's place is gone. */
  onClear?: () => void;
  placeholder: string;
  /** The id the caller's own `<label htmlFor>` points at. */
  inputId: string;
  /** The place the caller already has, by name: the field opens showing it, already picked. */
  initialQuery?: string;
  disabled?: boolean;
  /** The caller's input classes, so the field matches the form it sits in. */
  inputClassName?: string;
  /**
   * The sheet or dialog this field sits in should move focus here when it opens (`Sheet` looks for
   * `data-autofocus`). iOS focuses the feed location sheet's field the same way, unless a row is one
   * press away (`LocationSearchSheet.swift:81`).
   */
  focusOnOpen?: boolean;
};

/**
 * A place search: the field, its suggestions and every state they can be in — iOS's
 * LocationSearchSheet, as a combobox under the field (ARCHITECTURE §10). It owns nothing outside
 * itself: what a pick means is the caller's business.
 */
export function PlaceSearch({
  mode,
  bias,
  onPick,
  onClear,
  placeholder,
  inputId,
  initialQuery,
  disabled = false,
  inputClassName = "",
  focusOnOpen = false,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState(initialQuery !== undefined && initialQuery !== "");
  /** Escape closes the list and keeps the text; the next keystroke opens it again. */
  const [dismissed, setDismissed] = useState(false);
  const [highlightAt, setHighlight] = useState(-1);
  const listId = `${inputId}-suggestions`;

  const search = usePlaceSearch({
    mode,
    bias,
    initialQuery,
    onPick: (place) => {
      setPicked(true);
      onPick(place);
    },
  });
  const { phase, suggestions, resolvingId, pickError, query } = search;

  // A new answer starts with nothing highlighted, so Enter picks the first row (iOS :117-121).
  useEffect(() => setHighlight(-1), [suggestions]);
  /** Clamped as it is read, so a shorter answer drops the highlight in that render, not after it. */
  const highlight = highlightAt < suggestions.length ? highlightAt : -1;

  const typed = (text: string) => {
    if (picked) {
      setPicked(false);
      onClear?.();
    }
    setDismissed(false);
    search.type(text);
  };

  const clear = () => {
    if (picked) {
      setPicked(false);
      onClear?.();
    }
    setDismissed(false);
    search.clear();
    inputRef.current?.focus();
  };

  const message = searchMessage(dismissed ? "idle" : phase, { mode, query: query.trim() });
  const open = !dismissed && !disabled && (suggestions.length > 0 || message !== null);
  const busy = resolvingId !== null;

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // Escape keeps the text and closes the list; Tab leaves the field, so the list closes too.
    if (event.key === "Escape" || event.key === "Tab") {
      // An open list is what Escape closes first: the sheet this field sits in must not take the
      // same press and close itself (ticket 2.2's QA found it).
      if (event.key === "Escape" && open) event.stopPropagation();
      setDismissed(true);
      return;
    }
    if (!open || busy || suggestions.length === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const down = event.key === "ArrowDown";
      const last = suggestions.length - 1;
      setHighlight((at) => (down ? (at >= last ? 0 : at + 1) : at <= 0 ? last : at - 1));
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const row = suggestions[highlight] ?? suggestions[0];
      if (row) search.pick(row);
    }
  }

  return (
    <div className="relative">
      <input
        ref={inputRef}
        id={inputId}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={highlight >= 0 ? `${listId}-${highlight}` : undefined}
        value={query}
        disabled={disabled}
        onChange={(e) => typed(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        // Chrome fills a field named like an address from the saved profile; this turns that off.
        autoComplete="new-password"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        data-autofocus={focusOnOpen ? "" : undefined}
        className={`${inputClassName} ${picked ? "ring-1 ring-emerald-500/50" : ""} ${query ? "pr-10" : ""}`}
      />
      {query && !disabled && (
        <button
          type="button"
          onClick={clear}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-fg-faint transition-colors hover:bg-fill-strong hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <Icon name="x-mark" className="h-4 w-4" strokeWidth={2} />
        </button>
      )}

      {open && (
        <div className="absolute left-0 right-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-hairline bg-elevated">
          {pickError && <p className="border-b border-hairline px-4 py-2.5 text-xs text-red-400">{pickError}</p>}
          <ul id={listId} role="listbox" aria-busy={busy} className="max-h-72 overflow-y-auto">
            {suggestions.map((row, index) => (
              <Row
                key={row.id}
                row={row}
                query={query}
                id={`${listId}-${index}`}
                highlighted={index === highlight}
                resolving={resolvingId === row.id}
                busy={busy}
                onPick={() => search.pick(row)}
              />
            ))}
          </ul>
          {message && (
            <div className="flex items-center gap-2 px-4 py-3">
              {phase === "searching" && <Spinner className="h-4 w-4 text-fg-muted" />}
              <div>
                <p className="text-sm text-fg-soft">{message.title}</p>
                {message.detail && <p className="text-xs text-fg-muted">{message.detail}</p>}
              </div>
            </div>
          )}
        </div>
      )}
      {/* Spoken, not seen: the list and the row below say the same thing on screen. */}
      <p aria-live="polite" className="sr-only">
        {pickError ?? message?.title ?? found(mode, suggestions.length)}
      </p>
    </div>
  );
}

/** What the list holds, for a screen reader: the field's own mode decides the word. */
function found(mode: PlaceSearchMode, count: number): string {
  if (count === 0) return "";
  const what = mode === "cities" ? "city" : "place";
  return count === 1 ? `1 ${what} found` : `${count} ${what === "city" ? "cities" : "places"} found`;
}

function Row({
  row,
  query,
  id,
  highlighted,
  resolving,
  busy,
  onPick,
}: {
  row: PlaceSuggestion;
  query: string;
  id: string;
  highlighted: boolean;
  resolving: boolean;
  busy: boolean;
  onPick: () => void;
}) {
  return (
    <li
      id={id}
      role="option"
      aria-selected={highlighted}
      aria-disabled={busy}
      // mousedown only keeps the focus in the field; the pick is on click, which a screen
      // reader's own activation fires as well.
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => {
        if (!busy) onPick();
      }}
      className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 px-4 py-2.5 transition-colors ${
        highlighted ? "bg-fill" : "hover:bg-fill"
      } ${busy && !resolving ? "opacity-50" : ""}`}
    >
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm text-fg">
          <Highlighted text={row.main} query={query} />
        </span>
        {row.secondary && (
          <span className="truncate text-xs text-fg-muted">
            <Highlighted text={row.secondary} query={query} />
          </span>
        )}
      </span>
      {resolving && <Spinner className="h-4 w-4 shrink-0 text-fg-muted" label="Opening the place" />}
    </li>
  );
}

/** The characters the query matched, in bold. Text nodes only: never user content as HTML. */
function Highlighted({ text, query }: { text: string; query: string }) {
  const ranges = highlightRanges(text, query);
  if (ranges.length === 0) return <>{text}</>;
  const parts: ReactNode[] = [];
  let at = 0;
  for (const range of ranges) {
    if (range.start > at) parts.push(text.slice(at, range.start));
    parts.push(
      <strong key={range.start} className="font-semibold">
        {text.slice(range.start, range.end)}
      </strong>,
    );
    at = range.end;
  }
  if (at < text.length) parts.push(text.slice(at));
  return <>{parts}</>;
}
