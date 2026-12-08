"use client";

import { Field } from "~/components/ui/Field";
import { MAX_NAME_LENGTH } from "~/lib/validation/profile";
import type { Onboarding } from "../hooks/useOnboarding";

/**
 * Step 1 (iOS `RegistrationFullNameView`). The fields may arrive filled in: Apple hands over a
 * name on a first sign-in, and the page passed it down (Rules 35-37).
 */
export function NameStep({ flow }: { flow: Onboarding }) {
  const { answers, update } = flow;
  return (
    <div className="flex flex-col gap-3">
      <Field
        label="First name"
        placeholder="First Name"
        value={answers.firstName}
        onChange={(event) => update({ firstName: event.target.value })}
        autoComplete="given-name"
        maxLength={MAX_NAME_LENGTH}
      />
      <Field
        label="Last name"
        placeholder="Last Name"
        value={answers.lastName}
        onChange={(event) => update({ lastName: event.target.value })}
        autoComplete="family-name"
        maxLength={MAX_NAME_LENGTH}
      />
      <p className="text-sm text-fg-muted">That&apos;s how the other users will see you in Togeda</p>
    </div>
  );
}
