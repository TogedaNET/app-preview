"use client";

import { Icon } from "./Icon";

/**
 * − count + (iOS TicketQuantityStepper). `prominentAdd` fills + like the main button, so it's clear
 * where to start. The count is announced as it changes.
 */
export function QuantityStepper({
  value,
  label,
  canRemove,
  canAdd,
  prominentAdd = false,
  onChange,
}: {
  value: number;
  /** What's counted, for the buttons' names: "Add one VIP". */
  label: string;
  canRemove: boolean;
  canAdd: boolean;
  prominentAdd?: boolean;
  onChange: (next: number) => void;
}) {
  const base =
    "flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus sm:h-9 sm:w-9";
  return (
    <div className="flex items-center gap-2.5">
      <button
        type="button"
        aria-label={`Remove one ${label}`}
        disabled={!canRemove}
        onClick={(e) => {
          e.stopPropagation();
          onChange(value - 1);
        }}
        className={`${base} bg-fill-strong text-fg hover:bg-fill-strong-hover`}
      >
        <Icon name="minus" className="h-4 w-4" strokeWidth={2.25} />
      </button>
      <span aria-live="polite" className="min-w-5 text-center text-sm font-bold tabular-nums text-fg">
        {value}
      </span>
      <button
        type="button"
        aria-label={`Add one ${label}`}
        disabled={!canAdd}
        onClick={(e) => {
          e.stopPropagation();
          onChange(value + 1);
        }}
        className={`${base} ${prominentAdd ? "bg-primary text-on-primary hover:bg-primary-hover" : "bg-fill-strong text-fg hover:bg-fill-strong-hover"}`}
      >
        <Icon name="plus" className="h-4 w-4" strokeWidth={2.25} />
      </button>
    </div>
  );
}
