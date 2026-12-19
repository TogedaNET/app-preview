"use client";

import { useState } from "react";
import { Button } from "~/components/ui/Button";
import { Icon } from "~/components/ui/Icon";
import { RadioGroup } from "~/components/ui/RadioGroup";
import { Toast } from "~/components/ui/Toast";
import { eventsApi } from "~/lib/app-api/events";
import {
  type ChatPermissionChoices,
  SHARE_DESCRIPTION,
  SHARE_LABEL,
  SHARE_OPTIONS,
  WRITE_DESCRIPTION,
  WRITE_LABEL,
  WRITE_OPTIONS,
  changedFields,
  hasChanges,
} from "../logic/chat-permissions";

/** iOS's own words for a save that didn't go through (`EventChatPermissionView.swift:236`). */
const SAVE_FAILED = "Couldn't save the chat permissions. Please try again.";

/**
 * The ended event's chat permissions (iOS `EndedEventChatPermissionView`): who may write in the chat
 * and who may share events and clubs into it. The current values come from the server, so the radios
 * are right at first paint, and **only the fields that changed** are sent — the backend leaves a
 * missing one as it is.
 *
 * Two deliberate differences from iOS (SPEC D3, D5). iOS dismisses the screen on success, where a
 * toast of ours would unmount before it could be read, so this stays put, confirms, and makes the new
 * values its baseline. And iOS covers the screen with a full-screen spinner while saving, which would
 * hide the very choices being saved; the Save button says "Saving…" instead.
 */
export function ChatPermissionsForm({ eventId, saved }: { eventId: string; saved: ChatPermissionChoices }) {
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
      const res = await eventsApi.updateChatPermissions({ postId: eventId, ...changedFields(choices, baseline) });
      if (res.ok) {
        setBaseline(choices);
        setConfirmed(true);
      } else {
        // Only the 503 carries words written for this person: the route's own share-approval
        // sentence (R11). Every other refusal is `defineRoute`'s — "Unauthorized" for an expired
        // session, the rate-limit line — which is not copy to show a host.
        setFailure(res.status === 503 ? (res.data.error ?? SAVE_FAILED) : SAVE_FAILED);
      }
    } catch {
      setFailure(SAVE_FAILED);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <RadioGroup
        legend="Who can write in the chat:"
        options={WRITE_OPTIONS}
        labels={WRITE_LABEL}
        descriptions={WRITE_DESCRIPTION}
        value={choices.write}
        onChange={(write) => setChoices((c) => ({ ...c, write }))}
        disabled={busy}
      />
      <hr className="border-hairline" />
      <RadioGroup
        legend="Who can share events and clubs:"
        options={SHARE_OPTIONS}
        labels={SHARE_LABEL}
        descriptions={SHARE_DESCRIPTION}
        value={choices.share}
        onChange={(share) => setChoices((c) => ({ ...c, share }))}
        disabled={busy}
      />

      <p className="text-xs leading-relaxed text-fg-muted">
        This event has ended. The chat permissions are the only thing you can still change.
      </p>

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

      {confirmed && <Toast message="Chat permissions saved" onDone={() => setConfirmed(false)} />}
    </div>
  );
}
