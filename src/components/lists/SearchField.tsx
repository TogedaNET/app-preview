"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "~/components/ui/Icon";
import { INPUT_CLASSES } from "~/components/ui/Field";

/**
 * The search box above a people list (iOS's `.searchable` overlay in `UsersListView`).
 *
 * It owns what is typed and hands the caller a settled query, so a list reads once the typing
 * settles rather than once a keystroke — iOS debounces the same search by 1 s
 * (`EventViewModel.swift:214-224`); the web uses the repo's 300 ms, with the query cache cancelling
 * the answers that are overtaken. `onQueryChange("")` is sent straight away, because clearing should
 * bring the full list back at once rather than after a pause.
 */
export function SearchField({
  label,
  placeholder,
  onQueryChange,
  onTypingChange,
  debounceMs = 300,
  autoFocus = false,
}: {
  label: string;
  placeholder: string;
  onQueryChange: (query: string) => void;
  /** Every keystroke, trimmed, before the debounce. */
  onTypingChange?: (text: string) => void;
  debounceMs?: number;
  /** For a screen whose whole purpose is to be typed into. */
  autoFocus?: boolean;
}) {
  const [text, setText] = useState("");
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const emit = useRef(onQueryChange);
  emit.current = onQueryChange;
  const typing = useRef(onTypingChange);
  typing.current = onTypingChange;

  useEffect(() => {
    const query = text.trim();
    typing.current?.(query);
    if (!query) {
      emit.current("");
      return;
    }
    const timer = setTimeout(() => emit.current(query), debounceMs);
    return () => clearTimeout(timer);
  }, [text, debounceMs]);

  return (
    <div className="relative">
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <Icon
        name="magnifying-glass"
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-faint"
      />
      <input
        ref={input}
        id={id}
        type="search"
        autoFocus={autoFocus}
        autoComplete="off"
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        className={`${INPUT_CLASSES} border-hairline pl-10 focus:border-fg/30 ${text ? "pr-10" : ""} [&::-webkit-search-cancel-button]:hidden`}
      />
      {text && (
        <button
          type="button"
          onClick={() => {
            setText("");
            input.current?.focus();
          }}
          className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-fg-muted transition-colors hover:bg-glass hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <Icon name="x-mark" className="h-4 w-4" />
          <span className="sr-only">Clear the search</span>
        </button>
      )}
    </div>
  );
}
