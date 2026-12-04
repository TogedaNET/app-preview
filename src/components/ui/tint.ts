// The semantic tints of an icon disc (iOS TintedIcon): emerald success, amber pending or warning,
// red destructive or ended, blue info, stone neutral.

export type Tint = "blue" | "amber" | "red" | "emerald" | "stone";

/** A soft disc behind an icon: 15 % of the tint with its 300 shade on top. */
export const TINT_DISC: Record<Tint, string> = {
  blue: "bg-blue-500/15 text-blue-300",
  amber: "bg-amber-500/15 text-amber-300",
  red: "bg-red-500/15 text-red-300",
  emerald: "bg-emerald-500/15 text-emerald-300",
  stone: "bg-fill-strong text-fg-soft",
};
