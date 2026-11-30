import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

type Tone = "error" | "warning" | "info" | "success" | "neutral";

const STYLES: Record<Tone, { box: string; icon: string; defaultIcon: IconName }> = {
  error: { box: "border-red-500/35 bg-red-500/10", icon: "text-red-300", defaultIcon: "exclamation-circle" },
  warning: { box: "border-amber-500/35 bg-amber-500/10", icon: "text-amber-300", defaultIcon: "exclamation-triangle" },
  info: { box: "border-blue-500/35 bg-blue-500/10", icon: "text-blue-300", defaultIcon: "information-circle" },
  success: { box: "border-emerald-500/35 bg-emerald-500/10", icon: "text-emerald-300", defaultIcon: "check-circle" },
  neutral: { box: "border-white/15 bg-white/5", icon: "text-stone-300", defaultIcon: "information-circle" },
};

/** An inline message. Errors are announced at once (alert), the rest politely (status). */
export function Banner({
  tone,
  icon,
  title,
  children,
  action,
  live = true,
}: {
  tone: Tone;
  icon?: IconName;
  title?: string;
  children: ReactNode;
  action?: ReactNode;
  /** false for a banner that is part of the page, not news (it isn't announced). */
  live?: boolean;
}) {
  const style = STYLES[tone];
  const role = !live ? undefined : tone === "error" ? "alert" : "status";
  return (
    <div role={role} className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 ${style.box}`}>
      <Icon name={icon ?? style.defaultIcon} className={`mt-0.5 h-4.5 w-4.5 shrink-0 ${style.icon}`} strokeWidth={2} />
      <div className="min-w-0 flex-1 text-sm leading-snug text-stone-200">
        {title && <p className="font-semibold text-white">{title}</p>}
        <div className={title ? "mt-0.5 text-stone-300" : undefined}>{children}</div>
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  );
}
