"use client";

import { useEffect, useState } from "react";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { EmptyState } from "~/components/ui/EmptyState";
import { Field } from "~/components/ui/Field";
import { Icon } from "~/components/ui/Icon";
import { authApi } from "~/lib/app-api/auth";
import { useAuthFlow } from "./AuthFlowProvider";

const CODE_LENGTH = 6;
/** iOS `RegistrationCodeView.swift:25`. */
const RESEND_SECONDS = 30;

/**
 * The emailed confirmation code (iOS `RegistrationCodeView`). When the password came with the
 * person — they just registered, or logged in to an unconfirmed account — confirming also signs
 * them in, in one step, as iOS does (`:94-113`).
 *
 * Reached only in memory: nothing about this screen is in the URL, so opening it cold has no
 * address to confirm and says so instead of showing a form that cannot work.
 */
export function VerifyForm({ onSwitchToLogin }: { onSwitchToLogin?: () => void }) {
  const { handoff, go, finish } = useAuthFlow();
  const email = handoff?.email ?? "";
  const password = handoff?.password;
  const [code, setCode] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Not running on arrival: iOS leaves `isTimerActive` false, so Resend works at once (`:24-26`).
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (remaining <= 0) return;
    const id = setTimeout(() => setRemaining((seconds) => seconds - 1), 1000);
    return () => clearTimeout(id);
  }, [remaining]);

  async function resend() {
    setCode("");
    setError("");
    const res = await authApi.resendCode({ email });
    // iOS starts the countdown only when the resend succeeded (`:73-77`).
    if (res.ok) setRemaining(RESEND_SECONDS);
    else setError(res.data.error ?? "Couldn't send the code");
  }

  async function submit() {
    setSubmitted(true);
    if (code.length !== CODE_LENGTH || busy) return;
    setError("");
    setBusy(true);
    const res = await authApi.verify({ email, password, code, subToEmail: handoff?.subToEmail });
    if (!res.ok) {
      if (res.data.next === "login") {
        go("login", { handoff: { email }, notice: res.data.error ?? undefined });
        return;
      }
      setError(res.data.error ?? "Verification failed");
      setBusy(false);
      return;
    }
    if (res.data.user) {
      finish(res.data.user);
      return;
    }
    // Confirmed, but there was no password to sign in with. iOS cannot reach this state.
    go("login", { handoff: { email }, notice: "Your email is confirmed. Please log in." });
  }

  if (!email) {
    return (
      <EmptyState
        icon="question-mark-circle"
        title="We don't know which email to confirm."
        message="Open this step from the register or login screen so we know where the code was sent."
        action={
          <Button onClick={() => (onSwitchToLogin ? onSwitchToLogin() : go("login"))}>Go to login</Button>
        }
      />
    );
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <h1 className="text-xl font-bold break-words text-fg">Verification code sent to {email}</h1>

      <Field
        label="Code"
        value={code}
        onChange={(event) => setCode(event.target.value.replace(/\D/gu, "").slice(0, CODE_LENGTH))}
        placeholder="Code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={CODE_LENGTH}
        autoFocus
        error={
          submitted && code.length !== CODE_LENGTH
            ? "Please enter the code. If you haven't received it select the resend button."
            : undefined
        }
      />

      {error && <Banner tone="error">{error}</Banner>}

      {remaining > 0 ? (
        <p className="text-sm text-fg-muted" role="status">
          Resend code in {remaining} seconds
        </p>
      ) : (
        <Button variant="ghost" size="sm" className="self-start" onClick={() => void resend()}>
          <Icon name="arrow-uturn-left" className="h-4 w-4" strokeWidth={2} />
          Resend the code
        </Button>
      )}

      <Button
        type="submit"
        size="lg"
        fullWidth
        loading={busy}
        loadingLabel="Loading…"
        softDisabled={code.length !== CODE_LENGTH}
      >
        Complete
      </Button>
    </form>
  );
}
