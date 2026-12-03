"use client";

import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import { RichText } from "./RichText";

export type Tint = "blue" | "amber" | "red" | "emerald" | "stone";

const TINTS: Record<Tint, string> = {
  blue: "bg-blue-500/15 text-blue-300",
  amber: "bg-amber-500/15 text-amber-300",
  red: "bg-red-500/15 text-red-300",
  emerald: "bg-emerald-500/15 text-emerald-300",
  stone: "bg-white/10 text-stone-300",
};

/** iOS PageHeader: a tinted icon disc, a title and a subtitle (with **bold** runs). */
export function PageHeader({
  icon,
  tint = "blue",
  title,
  subtitle,
}: {
  icon?: IconName;
  tint?: Tint;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      {icon && (
        <span className={`mb-1 flex h-13 w-13 items-center justify-center rounded-full ${TINTS[tint]}`}>
          <Icon name={icon} className="h-6 w-6" strokeWidth={1.75} />
        </span>
      )}
      <h3 className="text-xl font-bold text-white">{title}</h3>
      {subtitle && (
        <p className="text-sm leading-relaxed text-stone-400">
          <RichText text={subtitle} />
        </p>
      )}
    </div>
  );
}

/** The action bar pinned to the bottom of the sheet's scrolling body. */
export function SheetFooter({ children }: { children: ReactNode }) {
  return (
    <div className="sticky -bottom-5 -mx-5 mt-6 -mb-5 flex flex-col gap-2.5 border-t border-white/10 bg-stone-900 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5">
      {children}
    </div>
  );
}
