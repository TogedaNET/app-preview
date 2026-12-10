"use client";

import { type KeyboardEvent, useId, useState } from "react";
import { INPUT_CLASSES } from "~/components/ui/Field";
import { Icon } from "~/components/ui/Icon";
import { filteredOccupations, showsOccupationList } from "~/lib/catalog/occupation-filter";
import { MAX_OCCUPATION_LENGTH } from "~/lib/validation/profile";

/**
 * The occupation field and its suggestions (iOS `RegistrationOccupationView`, and the same control
 * inside Edit Profile's `EditProfileView.swift:118-150`).
 *
 * Free text outside the 152 bundled suggestions is accepted — the list is a convenience, and iOS
 * hides it as soon as the text is exactly one of them. A combobox, like 1.4's place field: the
 * options are not tab stops (152 of them would bury the rest of the page), the arrow keys walk them
 * and Enter takes the highlighted one. With nothing highlighted, Enter does whatever the
 * surrounding form does, so free text is never silently replaced by a suggestion.
 *
 * Shared by onboarding's step 5 (ticket 1.5) and Edit Profile (ticket 1.8).
 */
export function OccupationField({
  value,
  onChange,
  label = "Occupation",
  labelHidden = false,
  error,
  disabled = false,
}: {
  value: string;
  onChange: (next: string) => void;
  label?: string;
  labelHidden?: boolean;
  error?: string;
  disabled?: boolean;
}) {
  const inputId = useId();
  const listId = `${inputId}-options`;
  const errorId = `${inputId}-error`;
  const [open, setOpen] = useState(false);
  const [highlightAt, setHighlight] = useState(-1);

  const options = filteredOccupations(value);
  const shown = open && showsOccupationList(value);
  const highlight = highlightAt < options.length ? highlightAt : -1;

  const choose = (occupation: string) => {
    onChange(occupation);
    setHighlight(-1);
    setOpen(false);
  };

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape" || event.key === "Tab") {
      setOpen(false);
      return;
    }
    if (!shown || options.length === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const down = event.key === "ArrowDown";
      const last = options.length - 1;
      setHighlight((at) => (down ? (at >= last ? 0 : at + 1) : at <= 0 ? last : at - 1));
      return;
    }
    if (event.key === "Enter" && highlight >= 0) {
      event.preventDefault();
      const option = options[highlight];
      if (option) choose(option);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={inputId}
        className={labelHidden ? "sr-only" : "text-xs font-medium text-fg-muted"}
      >
        {label}
      </label>
      <div className="relative">
        <Icon
          name="briefcase"
          className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-fg-faint"
        />
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={shown}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={highlight >= 0 ? `${listId}-${highlight}` : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          value={value}
          placeholder="Occupation"
          maxLength={MAX_OCCUPATION_LENGTH}
          autoComplete="off"
          disabled={disabled}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onChange={(event) => {
            onChange(event.target.value);
            setHighlight(-1);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          className={`${INPUT_CLASSES} border-hairline pl-10 focus:border-fg/30`}
        />
        {shown && (
          <ul
            id={listId}
            role="listbox"
            aria-label="Occupation suggestions"
            className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-xl border border-hairline bg-elevated py-1"
          >
            {options.map((option, index) => (
              <li
                key={option}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === highlight}
                // The input keeps the focus, so the click has to land before the blur closes this.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option)}
                className={`cursor-pointer px-4 py-2 text-sm font-semibold ${
                  index === highlight ? "bg-fill-strong text-fg" : "text-fg-soft hover:bg-fill"
                }`}
              >
                {option}
              </li>
            ))}
          </ul>
        )}
      </div>
      {error && (
        <p id={errorId} className="text-xs font-semibold text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
