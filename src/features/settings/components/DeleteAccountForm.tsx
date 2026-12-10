"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "~/components/ui/Button";
import { Icon } from "~/components/ui/Icon";
import { usersApi } from "~/lib/app-api/users";
import { MAX_DELETE_FEEDBACK_LENGTH } from "~/lib/app-api/schemas/users";
import { useSession } from "~/lib/session/SessionProvider";
import { deletePhrase, isDeleteConfirmed } from "../logic/delete-confirmation";

/**
 * Deleting the account (iOS `UserSettingsView.swift:156-266`), with iOS's copy and its order: the
 * paid-events check happens when Delete is pressed, not on load.
 *
 * The typed phrase is **re-checked on the server**, so this form's `disabled` is a convenience, not
 * the gate. There is no extra confirmation dialog on top: typing "{FirstName} Delete" *is* the
 * confirmation, and a stronger one than a dialog.
 */
export function DeleteAccountForm({ firstName }: { firstName: string }) {
  const router = useRouter();
  const { signOut } = useSession();
  const phrase = deletePhrase(firstName);
  const feedbackId = useId();
  const confirmId = useId();

  const [feedback, setFeedback] = useState("");
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [paidEvents, setPaidEvents] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const ready = isDeleteConfirmed(typed, firstName);

  async function remove() {
    setBusy(true);
    setFailure(null);
    setPaidEvents(false);
    try {
      const res = await usersApi.deleteAccount({ confirmation: typed, feedback });
      if (res.ok) {
        // The route already cleared the session cookies; this clears the browser's own state.
        await signOut();
        router.replace("/");
        return;
      }
      if (res.data.code === "HasPaidPosts") setPaidEvents(true);
      else setFailure(res.data.error ?? "Couldn't delete your account. Please try again.");
    } catch {
      setFailure("Couldn't reach Togeda. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <h1 className="text-center text-base font-bold text-fg">
        Once you click &apos;Delete Account&apos; your account will be permanently removed and cannot be recovered.
      </h1>

      <div>
        <label htmlFor={feedbackId} className="block text-sm font-semibold text-fg-muted">
          Before you go, would you share why you&apos;re deleting your account?
        </label>
        <textarea
          id={feedbackId}
          rows={8}
          value={feedback}
          onChange={(event) => setFeedback(event.target.value)}
          maxLength={MAX_DELETE_FEEDBACK_LENGTH}
          placeholder="(Optional) Your feedback helps us improve :)"
          className="mt-2 w-full resize-y rounded-xl border border-hairline bg-fill px-4 py-3 text-sm text-fg placeholder-fg-faint outline-none transition-colors focus:border-fg/30 focus:bg-fill-strong focus-visible:ring-2 focus-visible:ring-focus"
        />
        <p className="mt-1 text-right text-xs text-fg-faint">
          {feedback.length}/{MAX_DELETE_FEEDBACK_LENGTH}
        </p>
      </div>

      <div>
        <label htmlFor={confirmId} className="block text-sm font-semibold text-fg-muted">
          Write &apos;{phrase}&apos; to confirm your request.
        </label>
        <input
          id={confirmId}
          type="text"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          maxLength={200}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder={phrase}
          className="mt-2 w-full rounded-xl border border-hairline bg-fill px-4 py-3 text-sm font-semibold text-fg placeholder-fg-faint outline-none transition-colors focus:border-fg/30 focus:bg-fill-strong focus-visible:ring-2 focus-visible:ring-focus"
        />
      </div>

      <div aria-live="polite" className="space-y-3">
        {paidEvents && (
          <p className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            <Icon name="exclamation-triangle" className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            You currently have one or more active paid events. Please complete them before proceeding.
          </p>
        )}
        {failure && (
          <p className="flex items-start gap-2 text-xs text-red-400">
            <Icon name="exclamation-circle" className="mt-px h-4 w-4 shrink-0" aria-hidden />
            {failure}
          </p>
        )}
      </div>

      <Button
        variant="danger"
        size="lg"
        fullWidth
        disabled={!ready}
        loading={busy}
        loadingLabel="Deleting…"
        onClick={() => void remove()}
      >
        Delete Account
      </Button>
    </div>
  );
}
