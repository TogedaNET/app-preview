"use client";

import { useState } from "react";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { Field } from "~/components/ui/Field";
import { Icon } from "~/components/ui/Icon";
import { authApi } from "~/lib/app-api/auth";
import { DIRECT_MARKETING_AGREEMENT } from "~/lib/links/legal";
import { hasWhitespace, isValidPassword, passwordsMatch } from "~/lib/validation/password";
import { isValidEmail } from "../logic/validation";
import { useGoogleSignIn } from "../hooks/useGoogleSignIn";
import { useAuthFlow } from "./AuthFlowProvider";
import { GoogleButton } from "./GoogleButton";
import { PasswordChecklist } from "./PasswordChecklist";
import { PasswordToggle } from "./PasswordToggle";

/**
 * Creating an account (iOS `RegistrationView`). Success goes to the code screen carrying the email,
 * the password and the email-updates choice in memory — never in the URL.
 */
export function RegisterForm({ onSwitchToLogin }: { onSwitchToLogin?: () => void }) {
  const { handoff, go, finish } = useAuthFlow();
  const [email, setEmail] = useState(handoff?.email ?? "");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  // Unticked: iOS `RegistrationView.swift:23`. A pre-ticked consent box isn't consent.
  const [subToEmail, setSubToEmail] = useState(false);
  const [shown, setShown] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const google = useGoogleSignIn(finish);

  const emailOk = isValidEmail(email);
  const matches = passwordsMatch(password, confirmation);
  const spaces = hasWhitespace(password);
  // iOS `RegistrationView.swift:228`.
  const canSubmit = emailOk && matches && isValidPassword(password) && !spaces;

  // One warning at a time, in iOS's order (`RegistrationView.swift:133-145`). The whitespace one has
  // no submit guard there either: it appears the moment a space is typed.
  const emailWarning = submitted && !emailOk ? "Please enter a valid email." : undefined;
  const spaceWarning = !emailWarning && spaces ? "The password should not contain any spaces." : undefined;
  const matchWarning =
    !emailWarning && !spaceWarning && submitted && !matches ? "The two passwords do not match." : undefined;

  async function submit() {
    setSubmitted(true);
    if (!canSubmit || busy) return;
    setError("");
    setBusy(true);
    const res = await authApi.register({ email, password });
    if (!res.ok) {
      // A taken email sends the person to Login, as iOS pushes it (`RegistrationView.swift:248`),
      // with the **email only** prefilled — not the password they typed for an account that is
      // someone's already (SPEC §10). The message rides along and is announced there.
      if (res.data.next === "login") {
        go("login", { handoff: { email }, notice: res.data.error ?? "User already exists." });
        return;
      }
      setError(res.data.error ?? "Registration failed");
      setBusy(false);
      return;
    }
    go("verify", { handoff: { email, password, subToEmail } });
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <h1 className="text-xl font-bold text-fg">Create an account</h1>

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
        error={emailWarning}
      />

      <Field
        label="Password"
        type={shown ? "text" : "password"}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        placeholder="Password"
        autoComplete="new-password"
        error={spaceWarning}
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

      <PasswordChecklist password={password} showErrors={submitted} />

      <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-snug text-fg-muted">
        <input
          type="checkbox"
          checked={subToEmail}
          onChange={(event) => setSubToEmail(event.target.checked)}
          className="peer sr-only"
        />
        {/* The box is drawn, so the ring has to follow the hidden input's focus (`peer-*`). */}
        <span
          aria-hidden
          className={`mt-px flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-focus ${
            subToEmail ? "border-primary bg-primary text-on-primary" : "border-hairline-strong bg-fill"
          }`}
        >
          {subToEmail && <Icon name="check" className="h-3 w-3" strokeWidth={3} />}
        </span>
        <span>
          I agree to receive email updates from Togeda about events, products, apps, news, and other
          information included in our{" "}
          <a
            href={DIRECT_MARKETING_AGREEMENT}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="font-medium text-fg-soft underline underline-offset-2 hover:text-fg"
          >
            Direct Marketing Agreement
          </a>
          .
        </span>
      </label>

      {(error || google.error) && <Banner tone="error">{error || google.error}</Banner>}

      <Button type="submit" size="lg" fullWidth loading={busy} loadingLabel="Submit" softDisabled={!canSubmit}>
        Submit
      </Button>

      <GoogleButton onClick={google.start} busy={google.busy} />

      <p className="text-center text-sm text-fg-muted">
        Already have an account?{" "}
        <button
          type="button"
          onClick={() => (onSwitchToLogin ? onSwitchToLogin() : go("login"))}
          className="font-semibold text-fg underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          Log in
        </button>
      </p>
    </form>
  );
}
