import { Icon } from "./Icon";

/** A short CSS check that pops in (stands in for iOS's Lottie checkmark). */
export function SuccessCheck() {
  return (
    <span className="mx-auto flex h-18 w-18 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300 motion-safe:transition-transform motion-safe:duration-500 motion-safe:starting:scale-50">
      <Icon name="check" className="h-9 w-9" strokeWidth={2.25} />
    </span>
  );
}
