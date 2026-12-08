"use client";

import { useState } from "react";
import { Button } from "~/components/ui/Button";
import { Field } from "~/components/ui/Field";
import { Icon } from "~/components/ui/Icon";
import { SuccessCheck } from "~/components/ui/SuccessCheck";
import { usersApi } from "~/lib/app-api/users";
import { MAX_PASSWORD_LENGTH, PASSWORD_RULES_MESSAGE } from "~/lib/validation/password";
import { canSubmit, type ChangePasswordForm as Form, warningFor } from "../logic/change-password";
import { SettingsBackLink } from "./SettingsBackLink";

const EMPTY: Form = { currentPassword: "", newPassword: "", confirmation: "" };

/**
 * iOS `ChangePasswordView.swift`: three fields, one eye governing all three, and one warning at a
 * time in iOS's own order. The rules live in `../logic/change-password.ts`.
 *
 * The route calls Cognito, not the backend's query-string endpoint, and answers one of **our** codes
 * with **our** copy; Cognito's own wording never reaches here.
 */
export function ChangePasswordForm() {
  const [form, setForm] = useState<Form>(EMPTY);
  const [visible, setVisible] = useState(false);
  const [showWarnings, setShowWarnings] = useState(false);
  const [routeMessage, setRouteMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const ready = canSubmit(form);
  const warning = showWarnings ? warningFor(form, routeMessage) : routeMessage;

  const set = (key: keyof Form) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [key]: event.target.value }));
    setRouteMessage(null);
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready) {
      // iOS's disableWithOpacity + onTapGesture: pressing it reveals the warnings.
      setShowWarnings(true);
      return;
    }
    setBusy(true);
    setRouteMessage(null);
    try {
      const res = await usersApi.changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      if (res.ok) {
        setDone(true);
        setForm(EMPTY);
      } else {
        setRouteMessage(res.data.error ?? "Couldn't change your password. Please try again.");
        setShowWarnings(true);
      }
    } catch {
      setRouteMessage("Couldn't reach Togeda. Check your connection and try again.");
      setShowWarnings(true);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="flex flex-col items-center gap-4 py-10 text-center" aria-live="polite">
        <SuccessCheck />
        <div>
          <h2 className="text-lg font-bold text-fg">Password changed</h2>
          <p className="mt-1 text-sm text-fg-muted">You&apos;re still signed in on this device.</p>
        </div>
        <SettingsBackLink />
      </div>
    );
  }

  const eye = (
    <button
      type="button"
      onClick={() => setVisible((v) => !v)}
      aria-label={visible ? "Hide passwords" : "Show passwords"}
      className="flex h-9 w-9 items-center justify-center rounded-lg text-fg-muted transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      <Icon name={visible ? "eye-slash" : "eye"} className="h-5 w-5" />
    </button>
  );
  const type = visible ? "text" : "password";

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <h1 className="pb-2 text-center text-2xl font-bold text-fg">Change your password.</h1>

      <Field
        label="Old Password"
        type={type}
        value={form.currentPassword}
        onChange={set("currentPassword")}
        autoComplete="current-password"
        maxLength={MAX_PASSWORD_LENGTH}
        autoCapitalize="none"
        trailing={eye}
        required
      />
      <Field
        label="New Password"
        type={type}
        value={form.newPassword}
        onChange={set("newPassword")}
        autoComplete="new-password"
        maxLength={MAX_PASSWORD_LENGTH}
        autoCapitalize="none"
        trailing={eye}
        hint={PASSWORD_RULES_MESSAGE}
        required
      />
      <Field
        label="Confirm New Password"
        type={type}
        value={form.confirmation}
        onChange={set("confirmation")}
        autoComplete="new-password"
        maxLength={MAX_PASSWORD_LENGTH}
        autoCapitalize="none"
        trailing={eye}
        required
      />

      <p aria-live="polite" className="min-h-5">
        {warning && (
          <span className="flex items-start gap-2 text-xs text-amber-300">
            <Icon name="exclamation-triangle" className="mt-px h-4 w-4 shrink-0" aria-hidden />
            {warning}
          </span>
        )}
      </p>

      <Button type="submit" size="lg" fullWidth loading={busy} loadingLabel="Changing…" softDisabled={!ready}>
        Submit
      </Button>
    </form>
  );
}
