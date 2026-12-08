"use client";

import { useEffect, useRef } from "react";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { TextArea } from "~/components/ui/TextArea";
import { formatDateAndTime } from "~/lib/format/dates";
import { APPEAL_MAX_LENGTH, appealButtonLabel, canSendAppeal } from "../logic/countdown";
import type { BlockCaseState } from "../hooks/useBlockCase";

/**
 * The appeal form, as iOS's `appealCard` (`BlockedDeviceView.swift:139-187`).
 *
 * One field: the text. The case and the name, email and user id that go with it come from the
 * httpOnly cookie on the server — the person cannot appeal as somebody else, and does not have to
 * retype who they are.
 */
export function AppealCard({ state }: { state: BlockCaseState }) {
  const { appealText, setAppealText, secondsUntilAppeal, appealSentAt, appealError, sending, sendAppeal } = state;
  const ready = canSendAppeal({ text: appealText, seconds: secondsUntilAppeal });

  // This card only ever mounts because someone pressed Appeal, and it takes that button's place.
  // Without this, a keyboard user's focus falls back to the document and they lose their place.
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => field.current?.focus(), []);

  return (
    <Card padding="lg">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) sendAppeal();
        }}
      >
        <h2 className="text-sm font-semibold text-fg">Tell us what happened</h2>

        <TextArea
          ref={field}
          label="Your message"
          labelHidden
          placeholder="Your message"
          rows={10}
          maxLength={APPEAL_MAX_LENGTH}
          showCount
          value={appealText}
          onChange={(e) => setAppealText(e.target.value)}
          disabled={sending}
        />

        {appealError && <Banner tone="error">{appealError}</Banner>}

        {/* Both lines can stand at once, as on iOS (`BlockedDeviceView.swift:161-171`): a resend that
            fails must not erase the record that an earlier appeal did land. */}
        {appealSentAt && (
          <Banner tone="success" icon="check-circle">
            Appeal submitted at {formatDateAndTime(appealSentAt)}. Sending again replaces it.
          </Banner>
        )}

        <Button
          type="submit"
          size="lg"
          fullWidth
          loading={sending}
          loadingLabel="Sending…"
          // softDisabled, not disabled: a disabled button can't be focused, so a keyboard user
          // would never reach the reason it isn't ready (web-rules § every state).
          softDisabled={!ready}
          aria-describedby={!ready && secondsUntilAppeal <= 0 ? "appeal-why-disabled" : undefined}
          onClick={(e) => {
            if (!ready) e.preventDefault();
          }}
        >
          {appealButtonLabel({ seconds: secondsUntilAppeal, sent: appealSentAt !== null })}
        </Button>

        {!ready && secondsUntilAppeal <= 0 && (
          <p id="appeal-why-disabled" className="text-xs text-fg-muted">
            Write a message first.
          </p>
        )}
      </form>
    </Card>
  );
}
