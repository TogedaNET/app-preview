import type { ReactNode } from "react";

/** A chip (iOS TagStyle capsule): an interest or a category. */
export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-fill px-3 py-1 text-xs font-medium text-fg-soft">
      {children}
    </span>
  );
}
