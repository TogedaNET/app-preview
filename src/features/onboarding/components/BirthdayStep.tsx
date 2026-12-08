"use client";

import { useRef } from "react";
import { Field } from "~/components/ui/Field";
import type { Onboarding } from "../hooks/useOnboarding";

/** Digits only, as iOS's number pad allows (`RegistartionAgeView.swift:43-92`). */
const digits = (text: string, max: number) => text.replace(/\D/g, "").slice(0, max);

/**
 * Step 2 (iOS `RegistartionAgeView`): three number fields, DD / MM / YYYY. A full field moves the
 * cursor to the next one, as iOS's `onChange` does.
 */
export function BirthdayStep({ flow }: { flow: Onboarding }) {
  const { answers, update } = flow;
  const month = useRef<HTMLInputElement>(null);
  const year = useRef<HTMLInputElement>(null);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end gap-2">
        <Field
          className="w-20"
          label="Day"
          labelHidden
          placeholder="DD"
          inputMode="numeric"
          autoComplete="bday-day"
          value={answers.day}
          onChange={(event) => {
            const day = digits(event.target.value, 2);
            update({ day });
            if (day.length === 2) month.current?.focus();
          }}
        />
        <span aria-hidden className="pb-3 text-fg-faint">
          /
        </span>
        <Field
          ref={month}
          className="w-20"
          label="Month"
          labelHidden
          placeholder="MM"
          inputMode="numeric"
          autoComplete="bday-month"
          value={answers.month}
          onChange={(event) => {
            const value = digits(event.target.value, 2);
            update({ month: value });
            if (value.length === 2) year.current?.focus();
          }}
        />
        <span aria-hidden className="pb-3 text-fg-faint">
          /
        </span>
        <Field
          ref={year}
          className="w-28"
          label="Year"
          labelHidden
          placeholder="YYYY"
          inputMode="numeric"
          autoComplete="bday-year"
          value={answers.year}
          onChange={(event) => update({ year: digits(event.target.value, 4) })}
        />
      </div>
      <p className="text-sm text-fg-muted">Your age will be visible to others</p>
    </div>
  );
}
