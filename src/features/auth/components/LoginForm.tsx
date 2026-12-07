"use client";

import { useState } from "react";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { Field } from "~/components/ui/Field";
import { authApi } from "~/lib/app-api/auth";
import { isValidEmail } from "../logic/validation";
import { useGoogleSignIn } from "../hooks/useGoogleSignIn";
import { useAuthFlow } from "./AuthFlowProvider";
import { GoogleButton } from "./GoogleButton";
import { PasswordToggle } from "./PasswordToggle";

/** iOS `LoginView.swift:236-242` — login's own minimum, not the register rules. */
const MIN_LOGIN_PASSWORD = 6;

/**
 * Signing in with an email and a password (iOS `LoginView`). Used by `/login` and by `AuthDialog`;
 * it knows nothing about which, and leaves on `finish`.
 */
export function LoginForm({ onSwitchToRegister }: { onSwitchToRegister?: () => void }) {
  const { handoff, go, finish } = useAuthFlow();
  // Prefilled from the step before: a taken email from Register, a confirmed one from Verify. The
  // password is never prefilled (SPEC §10).
  const [email, setEmail] = useState(handoff?.email ?? "");
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const google = useGoogleSignIn(finish);

  const emailOk = isValidEmail(email);
  const passwordOk = password.length >= MIN_LOGIN_PASSWORD;
  // iOS `LoginView.swift:191`.
  const canSubmit = emailOk && passwordOk && email !== "" && password !== "";

  async function submit() {
    setSubmitted(true);
    if (!canSubmit || busy) return;
    setError("");
    setBusy(true);
    const res = await authApi.login({ email, password });
    if (!res.ok) {
      // An unconfirmed account is not an error: iOS pushes the code screen with both in hand
      // (`LoginView.swift:157-159`, `:204-206`). It does not resend; the code screen offers that.
      if (res.data.next === "verify") {
        go("verify", { handoff: { email, password } });
        return;
      }
      setError(res.data.error ?? "Login failed");
      setBusy(false);
      return;
    }
    finish(res.data.user);
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <h1 className="text-xl font-bold text-fg">Sign In to Your Account</h1>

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

      <Field
        label="Password"
        type={shown ? "text" : "password"}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        placeholder="Password"
        autoComplete="current-password"
        error={submitted && !passwordOk ? "The password should be at least 6 characters long." : undefined}
        trailing={<PasswordToggle shown={shown} onToggle={() => setShown((s) => !s)} />}
      />

      <button
        type="button"
        onClick={() => go("forgot")}
        className="self-end text-xs font-semibold text-fg-soft underline underline-offset-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        Forget Password?
      </button>

      {(error || google.error) && (
        <Banner tone="error">{error || google.error}</Banner>
      )}

      {/*
        iOS dims the button and still reveals the warnings when it is tapped
        (`LoginView.swift:191-196`), so `softDisabled`, not `disabled`: a truly disabled web button
        swallows the click and the person never learns what is wrong.
      */}
      <Button type="submit" size="lg" fullWidth loading={busy} loadingLabel="Loading…" softDisabled={!canSubmit}>
        Login
      </Button>

      <GoogleButton onClick={google.start} busy={google.busy} />

      <p className="text-center text-sm text-fg-muted">
        Don&apos;t have an account?{" "}
        <button
          type="button"
          onClick={() => (onSwitchToRegister ? onSwitchToRegister() : go("register"))}
          className="font-semibold text-fg underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          Register
        </button>
      </p>
    </form>
  );
}
