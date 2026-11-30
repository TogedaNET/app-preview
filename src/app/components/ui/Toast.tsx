"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icon";

type Tone = "success" | "error" | "warning";

const STYLES: Record<Tone, { box: string; icon: "check-circle" | "exclamation-circle" | "exclamation-triangle" }> = {
  success: { box: "border-emerald-500/35 text-emerald-200", icon: "check-circle" },
  error: { box: "border-red-500/35 text-red-200", icon: "exclamation-circle" },
  warning: { box: "border-amber-500/35 text-amber-200", icon: "exclamation-triangle" },
};

/**
 * A short message over the page (iOS BannerService): top centre, gone after `duration`, paused
 * while hovered or focused. Announced politely; errors at once.
 */
export function Toast({
  message,
  tone = "success",
  duration = 3000,
  onDone,
}: {
  message: string;
  tone?: Tone;
  duration?: number;
  onDone: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [paused, setPaused] = useState(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (paused) return;
    const id = setTimeout(() => onDoneRef.current(), duration);
    return () => clearTimeout(id);
  }, [paused, duration, message]);

  if (!mounted) return null;
  const style = STYLES[tone];
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-4 z-10000 flex justify-center px-4">
      <div
        role={tone === "error" ? "alert" : "status"}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        className={`pointer-events-auto flex max-w-md items-start gap-2.5 rounded-2xl border bg-stone-900/95 px-4 py-3 text-sm backdrop-blur-sm motion-safe:transition-all motion-safe:starting:-translate-y-2 motion-safe:starting:opacity-0 ${style.box}`}
      >
        <Icon name={style.icon} className="mt-px h-4.5 w-4.5 shrink-0" strokeWidth={2} />
        <span className="text-stone-100">{message}</span>
      </div>
    </div>,
    document.body,
  );
}
