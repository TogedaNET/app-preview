import { Icon } from "~/components/ui/Icon";
import { STEP_ICONS, STEP_TITLES, STEPS, stepNumber, TOTAL_STEPS, type StepId } from "../logic/steps";

/**
 * The eight steps as a track of icons, the current one larger — iOS's
 * `RegistrationEmojiProgressBar` (`Components/RegistrationStepProgressBar.swift`), without its
 * shadows and per-step accent colours, which the web's dark-only palette does not have.
 *
 * One `<progress>`-like announcement rather than eight: a screen reader hears "Step 3 of 8",
 * which is the whole of what the bar says.
 */
export function StepProgress({ current }: { current: StepId }) {
  const at = stepNumber(current);
  const filled = ((at - 1) / (TOTAL_STEPS - 1)) * 100;
  return (
    <div
      role="group"
      aria-label={`Step ${at} of ${TOTAL_STEPS}: ${STEP_TITLES[current]}`}
      className="relative mx-auto flex w-full max-w-sm items-center justify-between py-2"
    >
      {/* The track, behind the icons: a hairline, filled up to the current step. */}
      <div aria-hidden className="absolute inset-x-3.5 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-fill">
        <div
          className="h-full rounded-full bg-fg/25 transition-[width] duration-500 motion-reduce:transition-none"
          style={{ width: `${filled}%` }}
        />
      </div>
      {STEPS.map((step) => {
        const number = stepNumber(step);
        const state = number === at ? "current" : number < at ? "done" : "upcoming";
        return (
          <span
            key={step}
            aria-hidden
            className={`relative flex items-center justify-center rounded-full border transition-all motion-reduce:transition-none ${
              state === "current"
                ? "h-7.5 w-7.5 border-fg/25 bg-glass text-fg backdrop-blur"
                : state === "done"
                  ? "h-5 w-5 border-hairline bg-glass text-fg-muted backdrop-blur"
                  : "h-4.5 w-4.5 border-transparent bg-fill text-fg-faint"
            }`}
          >
            <Icon
              name={STEP_ICONS[step]}
              className={state === "current" ? "h-3.5 w-3.5" : "h-2.5 w-2.5"}
              strokeWidth={2}
            />
          </span>
        );
      })}
    </div>
  );
}
