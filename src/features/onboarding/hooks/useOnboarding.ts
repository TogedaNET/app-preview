"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { authApi } from "~/lib/app-api/auth";
import { isAccountBlocked } from "~/lib/app-api/errors";
import { userKeys } from "~/lib/query/keys";
import { useSession } from "~/lib/session/SessionProvider";
import {
  canLeaveStep,
  emptyAnswers,
  type OnboardingAnswers,
  stepWarning,
  toProfileRequest,
} from "../logic/answers";
import { type StepId, stepFromSearch, stepNumber, STEPS } from "../logic/steps";

/** Everything the eight steps and the frame around them need. */
export type Onboarding = {
  step: StepId;
  answers: OnboardingAnswers;
  update: (patch: Partial<OnboardingAnswers>) => void;
  /** The step's own warning, shown only once `Next` has been pressed (iOS's `displayError`). */
  warning: string | null;
  /** `Next` on steps 1-7, `Submit` on step 8. Reveals the warning when the step is not finished. */
  next: () => void;
  back: () => void;
  busy: boolean;
  /** A step is doing work of its own (step 6 uploading): `Next` waits for it. */
  setStepBusy: (busy: boolean) => void;
  /** Why the profile could not be saved. */
  error: string;
  /** The step cannot be left yet, so `Next` looks disabled but still answers (`softDisabled`). */
  blocked: boolean;
};

export function useOnboarding({
  prefill,
  returnTo,
}: {
  prefill: { firstName: string; lastName: string };
  returnTo: string;
}): Onboarding {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { signOut } = useSession();
  const [answers, setAnswers] = useState(() => emptyAnswers(prefill));
  const [step, setStep] = useState<StepId>("name");
  const [shown, setShown] = useState(false);
  const [saving, setSaving] = useState(false);
  const [stepBusy, setStepBusy] = useState(false);
  const [error, setError] = useState("");
  const busy = saving || stepBusy;

  // Back and Forward walk the steps instead of leaving the flow: every step forward is pushed, and
  // a pop reads the step back out of the address. The answers stay in memory, so a *reload* starts
  // again at step 1 (Rule 31) — which is why the address is never read on mount.
  useEffect(() => {
    const onPop = () => {
      setStep(stepFromSearch(window.location.search) ?? "name");
      setShown(false);
      setError("");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const update = useCallback((patch: Partial<OnboardingAnswers>) => {
    setAnswers((current) => ({ ...current, ...patch }));
  }, []);

  const go = useCallback((to: StepId) => {
    const url = new URL(window.location.href);
    url.searchParams.set("step", String(stepNumber(to)));
    window.history.pushState(null, "", url.pathname + url.search);
    setStep(to);
    setShown(false);
    setError("");
  }, []);

  const submit = useCallback(async () => {
    const body = toProfileRequest(answers);
    if (!body) return;
    setSaving(true);
    setError("");
    try {
      const res = await authApi.saveProfile(body);
      if (!res.ok) {
        // The account itself is blocked: there is no profile to make. Signed out here; ticket 1.6
        // adds the state that explains it.
        if (isAccountBlocked(res)) {
          void signOut();
          return;
        }
        setError(res.data.error ?? "Failed to create profile");
        setSaving(false);
        return;
      }
      // The cached profile says this account has none; drop it rather than guess at the new one, so
      // nothing reads a value we made up and the gate on the next page waits for the real answer.
      queryClient.removeQueries({ queryKey: userKeys.me() });
      // replace, not push: Back must not return to a flow that has already been submitted.
      router.replace(returnTo);
    } catch {
      setError("Network error. Please try again.");
      setSaving(false);
    }
  }, [answers, queryClient, router, returnTo, signOut]);

  const blocked = !canLeaveStep(step, answers);

  const next = useCallback(() => {
    if (busy) return;
    if (!canLeaveStep(step, answers)) {
      setShown(true);
      return;
    }
    const at = STEPS.indexOf(step);
    const after = STEPS[at + 1];
    if (after) go(after);
    else void submit();
  }, [busy, step, answers, go, submit]);

  const back = useCallback(() => {
    // Every step forward was pushed, so the history entry is the step before this one.
    window.history.back();
  }, []);

  return {
    step,
    answers,
    update,
    warning: shown ? stepWarning(step, answers) : null,
    next,
    back,
    busy,
    setStepBusy,
    error,
    blocked,
  };
}
