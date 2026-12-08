"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { Button } from "~/components/ui/Button";
import { Icon } from "~/components/ui/Icon";
import { Toast } from "~/components/ui/Toast";
import { usersApi } from "~/lib/app-api/users";
import { userKeys } from "~/lib/query/keys";
import { flagsFrom, hasChanges, type PrivacyChoices, type Visibility, VISIBILITY_LABEL } from "../logic/privacy";

/** iOS's descriptions, verbatim (`UserPrivacyView.swift:45-79`). */
const DESCRIPTIONS: Record<"events" | "clubs", Record<Visibility, string>> = {
  events: {
    everyone: "All users can see the events on your profile.",
    friendsOnly: "Only your friends can see the events on your profile.",
  },
  clubs: {
    everyone: "All users can see the clubs on your profile.",
    friendsOnly: "Only your friends can see the clubs on your profile.",
  },
};

const OPTIONS: readonly Visibility[] = ["everyone", "friendsOnly"];

function Group({
  kind,
  legend,
  value,
  onChange,
}: {
  kind: "events" | "clubs";
  legend: string;
  value: Visibility;
  onChange: (next: Visibility) => void;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-3 text-base font-semibold text-fg">{legend}</legend>
      <div className="space-y-3">
        {OPTIONS.map((option) => (
          <label key={option} className="flex cursor-pointer items-start gap-3">
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            />
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-fg">{VISIBILITY_LABEL[option]}</span>
              <span className="mt-0.5 block text-sm text-fg-muted">{DESCRIPTIONS[kind][option]}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * User Privacy (iOS `UserPrivacyView.swift`): two choices and a Save that is disabled until
 * something changed. The current values come from the server, so there is no loading state.
 *
 * **Two deliberate differences from iOS.** iOS calls the endpoint with `try?`, throws the error
 * away, and pops two screens whether or not it worked — a silent failure that leaves someone
 * believing a setting changed. And on success it navigates back, where a toast of ours would unmount
 * before it could be read, so this stays put, confirms, and resets its baseline.
 */
export function PrivacyForm({ saved }: { saved: PrivacyChoices }) {
  const client = useQueryClient();
  const [baseline, setBaseline] = useState(saved);
  const [choices, setChoices] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const changed = hasChanges(choices, baseline);

  async function save() {
    setBusy(true);
    setFailure(null);
    try {
      const res = await usersApi.updatePrivacy(flagsFrom(choices));
      if (res.ok) {
        setBaseline(choices);
        setConfirmed(true);
        // The shell reads the same profile, so it must not keep the old flags.
        await client.invalidateQueries({ queryKey: userKeys.me() });
      } else {
        setFailure(res.data.error ?? "Couldn't save your privacy settings. Please try again.");
      }
    } catch {
      setFailure("Couldn't reach Togeda. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <Group
        kind="events"
        legend="Who can see your events:"
        value={choices.events}
        onChange={(events) => setChoices((c) => ({ ...c, events }))}
      />
      <hr className="border-hairline" />
      <Group
        kind="clubs"
        legend="Who can see your clubs:"
        value={choices.clubs}
        onChange={(clubs) => setChoices((c) => ({ ...c, clubs }))}
      />

      <div aria-live="polite">
        {failure && (
          <p className="mb-3 flex items-start gap-2 text-xs text-red-400">
            <Icon name="exclamation-circle" className="mt-px h-4 w-4 shrink-0" aria-hidden />
            {failure}
          </p>
        )}
      </div>

      <Button size="lg" fullWidth loading={busy} loadingLabel="Saving…" disabled={!changed} onClick={() => void save()}>
        Save
      </Button>

      {confirmed && <Toast message="Privacy settings saved" onDone={() => setConfirmed(false)} />}
    </div>
  );
}
