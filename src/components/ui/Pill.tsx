import type { CSSProperties, ReactNode } from "react";

type Tone = "neutral" | "emerald" | "amber" | "red" | "blue";

const TONES: Record<Tone, string> = {
  neutral: "bg-white/8 text-stone-300 border-white/10",
  emerald: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  amber: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  red: "bg-red-500/15 text-red-300 border-red-500/30",
  blue: "bg-blue-500/15 text-blue-300 border-blue-500/40",
};

/** A small rounded label: status, price, discount or a chip. `accent` (a checked palette colour) overrides the tone. */
export function Pill({
  tone = "neutral",
  accent,
  children,
  className = "",
}: {
  tone?: Tone;
  accent?: string | null;
  children: ReactNode;
  className?: string;
}) {
  const style: CSSProperties | undefined = accent
    ? { backgroundColor: `${accent}26`, borderColor: `${accent}66`, color: accent }
    : undefined;
  return (
    <span
      style={style}
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${accent ? "" : TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
