"use client";

import { useId } from "react";
import { SheetBody, SheetFrame, SheetHeader } from "~/components/ui/Sheet";
import { Tabs } from "~/components/ui/Tabs";
import type { SessionUser } from "~/lib/app-api/types/auth";
import { type AuthStep, AuthDialogFlow, useAuthFlow } from "./AuthFlowProvider";
import { ForgotPasswordForm } from "./ForgotPasswordForm";
import { LoginForm } from "./LoginForm";
import { RegisterForm } from "./RegisterForm";
import { VerifyForm } from "./VerifyForm";

const TABS = [
  { id: "login", label: "Log in" },
  { id: "register", label: "Register" },
] as const;

const TITLES: Record<AuthStep, string> = {
  login: "Log in",
  register: "Register",
  verify: "Confirm your email",
  forgot: "Reset your password",
};

/**
 * Signing in **without leaving the page**. The three join call sites open this when a signed-out
 * visitor acts on an event or a club: the pending action waits in the provider and runs the moment
 * the person is in, on the page they never left. Navigating to `/login` would lose that.
 *
 * iOS has no in-context sign-in — it pushes the whole login stack — so the segmented control at the
 * top is the web's own (SPEC §10). The forms inside are the same ones the four pages render.
 */
function Steps({ step, titleId, onClose }: { step: AuthStep; titleId: string; onClose: () => void }) {
  const { go } = useAuthFlow();
  const panelId = useId();
  const onTabs = step === "login" || step === "register";

  return (
    <>
      <SheetHeader
        titleId={titleId}
        title={TITLES[step]}
        hideTitle={onTabs}
        onClose={onClose}
        onBack={onTabs ? null : () => go("login")}
      />
      <SheetBody>
        {onTabs && (
          <div className="mb-5">
            <Tabs
              items={TABS}
              value={step}
              onChange={(id) => go(id)}
              label="Log in or register"
              panelId={panelId}
            />
          </div>
        )}
        <div id={panelId} role={onTabs ? "tabpanel" : undefined}>
          {step === "login" && <LoginForm onSwitchToRegister={() => go("register")} />}
          {step === "register" && <RegisterForm onSwitchToLogin={() => go("login")} />}
          {step === "verify" && <VerifyForm onSwitchToLogin={() => go("login")} />}
          {step === "forgot" && <ForgotPasswordForm onSwitchToLogin={() => go("login")} />}
        </div>
      </SheetBody>
    </>
  );
}

export function AuthDialog({
  initialStep = "login",
  onClose,
  onSignedIn,
}: {
  initialStep?: AuthStep;
  /** Closed without signing in: the caller drops whatever was pending. */
  onClose: () => void;
  /** Signed in: the caller closes the dialog and resumes. */
  onSignedIn: (user: SessionUser) => void;
}) {
  const titleId = useId();
  return (
    <SheetFrame labelledBy={titleId} onClose={onClose}>
      <AuthDialogFlow initialStep={initialStep} onDone={onSignedIn}>
        {(step) => <Steps step={step} titleId={titleId} onClose={onClose} />}
      </AuthDialogFlow>
    </SheetFrame>
  );
}
