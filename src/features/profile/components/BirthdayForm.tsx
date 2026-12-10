"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { ConfirmDialog } from "~/components/ui/ConfirmDialog";
import { Icon } from "~/components/ui/Icon";
import { usersApi } from "~/lib/app-api/users";
import { birthDateIssue, isCalendarDate, type BirthDateIssue } from "~/lib/validation/profile";

/** iOS's three warnings, in iOS's priority order (`EditProfileBirthdayView.swift:104-110`). */
const MESSAGES: Record<BirthDateIssue, string> = {
  invalid: "Please write a valid date.",
  tooYoung: "You must be at least 18 years old.",
  tooOld: "You can't be that old...",
};

/** Digits only, cut to the field's width, as iOS's `onChange` handlers do. */
const digits = (raw: string, width: number) => raw.replace(/\D/g, "").slice(0, width);

/**
 * The one-time birthday change (iOS `EditProfileBirthdayView`).
 *
 * Three fields that advance themselves, a permanent warning, and a confirmation naming the date.
 * The date is zero-padded before it is sent: iOS builds the string from its raw fields
 * (`:157`) and so sends `1990-3-5` for a single-digit day, which the route refuses (SPEC D1c).
 */
export function BirthdayForm() {
  const router = useRouter();
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [showError, setShowError] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const monthRef = useRef<HTMLInputElement>(null);
  const yearRef = useRef<HTMLInputElement>(null);

  const parts = { day, month, year };
  const issue = isCalendarDate(parts) ? birthDateIssue(parts) : "invalid";
  const ready = issue === null;
  /** What gets sent, and what the confirmation shows: always two and four digits. */
  const padded = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;

  async function submit() {
    if (saving || !ready) return;
    setSaving(true);
    setError(null);
    try {
      const res = await usersApi.updateBirthday({ birthDate: padded });
      // A 200 with `success: false` is a refusal, not a save: iOS shows this exact line for it.
      if (!res.ok || !res.data.success) {
        setError("We couldn't update your birthday. Please try again.");
        return;
      }
      router.push("/profile/edit");
      router.refresh();
    } catch {
      setError("We couldn't update your birthday. Please try again.");
    } finally {
      setSaving(false);
      setConfirming(false);
    }
  }

  const field =
    "w-full rounded-xl border border-hairline bg-glass px-3 py-3 text-center text-base font-bold text-fg tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";

  return (
    <div className="flex flex-col gap-4">
      {error && <Banner tone="error">{error}</Banner>}

      <h2 className="text-xl font-semibold text-fg">Change your birthday</h2>

      <div className="flex items-center gap-2">
        <label className="sr-only" htmlFor="birthday-day">
          Day
        </label>
        <input
          id="birthday-day"
          className={field}
          inputMode="numeric"
          autoComplete="off"
          placeholder="DD"
          value={day}
          disabled={saving}
          onChange={(event) => {
            const next = digits(event.target.value, 2);
            setDay(next);
            if (next.length === 2) monthRef.current?.focus();
          }}
        />
        <span aria-hidden className="text-fg-muted">
          /
        </span>
        <label className="sr-only" htmlFor="birthday-month">
          Month
        </label>
        <input
          id="birthday-month"
          ref={monthRef}
          className={field}
          inputMode="numeric"
          autoComplete="off"
          placeholder="MM"
          value={month}
          disabled={saving}
          onChange={(event) => {
            const next = digits(event.target.value, 2);
            setMonth(next);
            if (next.length === 2) yearRef.current?.focus();
          }}
        />
        <span aria-hidden className="text-fg-muted">
          /
        </span>
        <label className="sr-only" htmlFor="birthday-year">
          Year
        </label>
        <input
          id="birthday-year"
          ref={yearRef}
          className={field}
          inputMode="numeric"
          autoComplete="off"
          placeholder="YYYY"
          value={year}
          disabled={saving}
          onChange={(event) => setYear(digits(event.target.value, 4))}
        />
      </div>

      {/* iOS renders the word "permanent" in bold inside this sentence. */}
      <p className="flex items-start gap-2 rounded-xl bg-amber-500/12 p-3 text-sm text-amber-300">
        <Icon name="exclamation-triangle" className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>
          This change is <strong className="font-bold">permanent</strong>. You can only edit your birthday once —
          please enter your real date of birth, because you will not be able to change it again.
        </span>
      </p>

      {showError && issue !== null && (
        <p role="alert" className="text-sm font-semibold text-red-300">
          {MESSAGES[issue]}
        </p>
      )}

      <Button
        fullWidth
        loading={saving}
        onClick={() => (ready ? setConfirming(true) : setShowError(true))}
      >
        {saving ? "Saving…" : "Save"}
      </Button>

      {confirming && (
        <ConfirmDialog
          title="Confirm your birthday"
          message={`You're setting your birthday to ${day}/${month}/${year}. This cannot be undone.`}
          confirmLabel="Save"
          cancelLabel="Cancel"
          onConfirm={() => void submit()}
          onCancel={() => setConfirming(false)}
        />
      )}
    </div>
  );
}
