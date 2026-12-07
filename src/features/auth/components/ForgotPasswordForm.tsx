"use client";

import { useState } from "react";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { Field } from "~/components/ui/Field";
import { authApi } from "~/lib/app-api/auth";
import { hasWhitespace, isValidPassword, passwordsMatch } from "~/lib/validation/password";
import { isValidEmail } from "../logic/validation";
import { useAuthFlow } from "./AuthFlowProvider";
import { PasswordChecklist } from "./PasswordChecklist";
import { PasswordToggle } from "./PasswordToggle";

/**
 * Resetting a forgotten password (iOS `ForgottenPasswordView` → `ConfirmForgottenPasswordView`).
 *
 * **Two iOS screens, one route.** Step 2 cannot stand alone: it needs the email from step 1, and
 * that email must not go in a URL (SPEC §9). A reload therefore returns to step 1 with the field
 * empty — the code has already been sent, so a fresh one is one request away. iOS loses the state
 * on back as well.
 */
export function ForgotPasswordForm({ onSwitchToLogin }: { onSwitchToLogin?: () => void }) {
  const { go } = useAuthFlow();
  const [sent, setSent] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [code, setCode] = useState("");
  const [shown, setShown] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const emailOk = isValidEmail(email) && email !== "";
  const matches = passwordsMatch(password, confirmation);
  const spaces = hasWhitespace(password);
  // iOS `ConfirmForgottenPasswordView.swift:174`.
  const canReset = matches && code !== "" && isValidPassword(password) && !spaces;

  async function send() {
    setSubmitted(true);
    if (!emailOk || busy) return;
    setError("");
    setBusy(true);
    const res = await authApi.checkPassword({ email });
    setBusy(false);
    if (!res.ok) {
      setError(res.data.error ?? "Something went wrong.");
      return;
    }
    setSubmitted(false);
    setSent(true);
  }

  async function reset() {
    setSubmitted(true);
    if (!canReset || busy) return;
    setError("");
    setBusy(true);
    const res = await authApi.resetPassword({ email, password, code });
    if (!res.ok) {
      setError(res.data.error ?? "Couldn't change your password");
      setBusy(false);
      return;
    }
    // iOS pops both screens back to Login (`ConfirmForgottenPasswordView.swift:143-146`).
    go("login", { handoff: { email }, notice: "Your password has been changed." });
  }

  if (!sent) {
    return (
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <h1 className="text-xl font-bold text-fg">Please enter your email and a code will be send to you!</h1>

        <Field
          label="Email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Email"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          inputMode="email"
          autoFocus
          error={submitted && !emailOk ? "Please enter a valid email." : undefined}
        />

        {error && <Banner tone="error">{error}</Banner>}

        <Button type="submit" size="lg" fullWidth loading={busy} loadingLabel="Sending…" softDisabled={!emailOk}>
          Send
        </Button>

        <p className="text-center text-sm text-fg-muted">
          <button
            type="button"
            onClick={() => (onSwitchToLogin ? onSwitchToLogin() : go("login"))}
            className="font-semibold text-fg underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            Back to login
          </button>
        </p>
      </form>
    );
  }

  // One warning at a time, in iOS's order (`ConfirmForgottenPasswordView.swift:129-135`).
  const matchWarning = submitted && !matches ? "The two passwords do not match." : undefined;
  const codeWarning =
    !matchWarning && submitted && code === "" ? "Please enter the code you received on your email." : undefined;

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void reset();
      }}
    >
      <h1 className="text-xl font-bold text-fg">Enter the new Password!</h1>

      <Field
        label="Password"
        type={shown ? "text" : "password"}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        placeholder="Password"
        autoComplete="new-password"
        autoFocus
        error={spaces ? "The password should not contain any spaces." : undefined}
        trailing={<PasswordToggle shown={shown} onToggle={() => setShown((s) => !s)} />}
      />

      <Field
        label="Confirm Password"
        type={shown ? "text" : "password"}
        value={confirmation}
        onChange={(event) => setConfirmation(event.target.value)}
        placeholder="Confirm Password"
        autoComplete="new-password"
        error={matchWarning}
      />

      {/*
        iOS shows no checklist on this screen, so a failing rule only dims Submit with nothing said
        (`:174`). The same rules apply here as on Register, so the same checklist does — a dimmed
        button with no reason is not a state we ship.
      */}
      <PasswordChecklist password={password} showErrors={submitted} />

      <Field
        label="Code"
        value={code}
        onChange={(event) => setCode(event.target.value.replace(/\D/gu, "").slice(0, 6))}
        placeholder="Code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        hint="Enter the code you received on your email."
        error={codeWarning}
      />

      {error && <Banner tone="error">{error}</Banner>}

      <Button type="submit" size="lg" fullWidth loading={busy} loadingLabel="Loading…" softDisabled={!canReset}>
        Submit
      </Button>
    </form>
  );
}
