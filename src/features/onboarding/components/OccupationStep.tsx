"use client";

import { type KeyboardEvent, useState } from "react";
import { INPUT_CLASSES } from "~/components/ui/Field";
import { Icon } from "~/components/ui/Icon";
import { MAX_OCCUPATION_LENGTH } from "~/lib/validation/profile";
import { filteredOccupations, showsOccupationList } from "../logic/occupation-filter";
import type { Onboarding } from "../hooks/useOnboarding";

const LIST_ID = "onboarding-occupations";

/**
 * Step 5 (iOS `RegistrationOccupationView`): a text field over the 152 bundled suggestions. Free
 * text is accepted — the only rules are "not empty" and "at most 50 characters" (Rule 17).
 *
 * A combobox, like 1.4's place field: the options are not tab stops (152 of them would bury the
 * rest of the page), the arrow keys walk them and Enter takes the highlighted one.
 */
export function OccupationStep({ flow }: { flow: Onboarding }) {
  const { answers, update } = flow;
  const [open, setOpen] = useState(false);
  const [highlightAt, setHighlight] = useState(-1);

  const options = filteredOccupations(answers.occupation);
  const shown = open && showsOccupationList(answers.occupation);
  const highlight = highlightAt < options.length ? highlightAt : -1;

  const choose = (occupation: string) => {
    update({ occupation });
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
    // Enter takes the highlighted suggestion; with none highlighted it submits the step, so free
    // text is never silently replaced by a suggestion.
    if (event.key === "Enter" && highlight >= 0) {
      event.preventDefault();
      const option = options[highlight];
      if (option) choose(option);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="onboarding-occupation" className="text-xs font-medium text-fg-muted">
        Occupation
      </label>
      <div className="relative">
        <Icon
          name="briefcase"
          className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-fg-faint"
        />
        <input
          id="onboarding-occupation"
          type="text"
          role="combobox"
          aria-expanded={shown}
          aria-controls={LIST_ID}
          aria-autocomplete="list"
          aria-activedescendant={highlight >= 0 ? `${LIST_ID}-${highlight}` : undefined}
          value={answers.occupation}
          placeholder="Occupation"
          maxLength={MAX_OCCUPATION_LENGTH}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onChange={(event) => {
            update({ occupation: event.target.value });
            setHighlight(-1);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          className={`${INPUT_CLASSES} border-hairline pl-10 focus:border-fg/30`}
        />
        {shown && (
          <ul
            id={LIST_ID}
            role="listbox"
            aria-label="Occupation suggestions"
            className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-xl border border-hairline bg-elevated py-1"
          >
            {options.map((option, index) => (
              <li
                key={option}
                id={`${LIST_ID}-${index}`}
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
    </div>
  );
}
