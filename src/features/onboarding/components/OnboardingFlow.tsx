"use client";

import { useEffect, useRef, useState } from "react";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { ConfirmDialog } from "~/components/ui/ConfirmDialog";
import { Icon } from "~/components/ui/Icon";
import { ICON_BUTTON } from "~/components/layout/BackButton";
import { PageContainer } from "~/components/layout/PageContainer";
import { useSession } from "~/lib/session/SessionProvider";
import { interestsButtonLabel } from "../logic/answers";
import { STEP_TITLES, stepNumber } from "../logic/steps";
import { useOnboarding } from "../hooks/useOnboarding";
import { BirthdayStep } from "./BirthdayStep";
import { CityStep } from "./CityStep";
import { GenderStep } from "./GenderStep";
import { InterestsStep } from "./InterestsStep";
import { NameStep } from "./NameStep";
import { OccupationStep } from "./OccupationStep";
import { PhotosStep } from "./PhotosStep";
import { ReferralStep } from "./ReferralStep";
import { StepProgress } from "./StepProgress";

/**
 * The eight onboarding steps in one page: the progress bar, the step, its warning and the one
 * button that moves on. iOS pushes eight screens instead; the web swaps the step so the answers,
 * which live only in memory, survive going back (Rule 31).
 *
 * The only ways out are finishing and logging out — iOS's own choice, where `Back` on step 1 is a
 * Log Out alert. There is no navigation on a `(focus)` route.
 */
export function OnboardingFlow({
  prefill,
  returnTo,
}: {
  prefill: { firstName: string; lastName: string };
  returnTo: string;
}) {
  const flow = useOnboarding({ prefill, returnTo });
  const { signOut } = useSession();
  const [askLogout, setAskLogout] = useState(false);
  const stepBox = useRef<HTMLDivElement>(null);
  const first = stepNumber(flow.step) === 1;
  const last = flow.step === "referral";

  // Swapping the step would otherwise drop the keyboard back on the document, so `Tab` would start
  // again at the header on every step. Each step opens on its own first control, which is where
  // iOS's `@FocusState` puts the caret too.
  useEffect(() => {
    const target = stepBox.current?.querySelector<HTMLElement>(
      'input:not([type="hidden"]):not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    target?.focus();
  }, [flow.step]);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-hairline bg-canvas/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex h-12 w-full max-w-2xl items-center gap-1 px-1.5 md:px-3">
          {!first && (
            <button type="button" aria-label="Back" onClick={flow.back} className={ICON_BUTTON}>
              <Icon name="chevron-left" className="h-6 w-6" strokeWidth={2} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setAskLogout(true)}
            className="ml-auto rounded-full px-3 py-2 text-sm font-semibold text-fg-muted transition-colors hover:bg-fill hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            Log out
          </button>
        </div>
      </header>

      <PageContainer className="flex min-h-[calc(100dvh-3rem)] flex-col gap-5 py-5">
        <StepProgress current={flow.step} />
        <h1 className="text-center text-2xl font-bold text-fg">{STEP_TITLES[flow.step]}</h1>

        <form
          className="flex flex-1 flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            flow.next();
          }}
        >
          <div ref={stepBox} className="flex-1">
            <Step flow={flow} />
          </div>

          {/*
            The bar is sticky, and opaque, so the long interests list scrolls behind it instead of
            through it: `softDisabled` makes the button itself half-transparent. The warning rides
            with it, so the reason a press did nothing is always next to the button that revealed it.
          */}
          <div className="sticky bottom-0 -mx-4 flex flex-col gap-3 bg-canvas px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
            {flow.warning && <Banner tone="warning">{flow.warning}</Banner>}
            {flow.error && <Banner tone="error">{flow.error}</Banner>}

            <Button
              type="submit"
              size="lg"
              fullWidth
              loading={flow.busy}
              loadingLabel={last ? "Submit" : "Next"}
              softDisabled={flow.blocked}
            >
              {flow.step === "interests"
                ? interestsButtonLabel(flow.answers.interests.length)
                : last
                  ? "Submit"
                  : "Next"}
            </Button>
          </div>
        </form>
      </PageContainer>

      {askLogout && (
        <ConfirmDialog
          title="Log Out"
          message="Are you sure you want to log out?"
          confirmLabel="Yes"
          cancelLabel="No"
          destructive
          onConfirm={() => void signOut()}
          onCancel={() => setAskLogout(false)}
        />
      )}
    </>
  );
}

function Step({ flow }: { flow: ReturnType<typeof useOnboarding> }) {
  switch (flow.step) {
    case "name":
      return <NameStep flow={flow} />;
    case "birthday":
      return <BirthdayStep flow={flow} />;
    case "gender":
      return <GenderStep flow={flow} />;
    case "city":
      return <CityStep flow={flow} />;
    case "occupation":
      return <OccupationStep flow={flow} />;
    case "photos":
      return <PhotosStep flow={flow} />;
    case "interests":
      return <InterestsStep flow={flow} />;
    case "referral":
      return <ReferralStep flow={flow} />;
  }
}
