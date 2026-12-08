"use client";

import { Field } from "~/components/ui/Field";
import { Icon } from "~/components/ui/Icon";
import { MAX_REFERRAL_CODE_LENGTH } from "~/lib/validation/profile";
import type { Onboarding } from "../hooks/useOnboarding";

/**
 * Step 8 (iOS `RegistrationRefferalCodeView`): an optional referral code, then Submit.
 *
 * The code goes out exactly as it was typed — iOS sends `vm.referralCode` unchanged, and only the
 * keyboard's `.characters` autocapitalisation makes it upper case, which `autoCapitalize` does
 * here. A code pasted in lower case stays as it is: whether it matches is the backend's business.
 */
export function ReferralStep({ flow }: { flow: Onboarding }) {
  const { answers, update } = flow;
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <Icon name="ticket" className="h-10 w-10 text-fg-soft" />
      <p className="text-sm text-fg-muted">
        If a friend invited you, enter their referral code below. Completely optional — you can skip
        this anytime.
      </p>
      <Field
        className="w-full"
        label="Referral code"
        labelHidden
        placeholder="Enter referral code"
        value={answers.referralCode}
        onChange={(event) => update({ referralCode: event.target.value })}
        maxLength={MAX_REFERRAL_CODE_LENGTH}
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        hint="This won't affect your account — it's just a thank-you to whoever shared Togeda with you."
      />
    </div>
  );
}
