/**
 * The seal beside an Ambassador's or Partner's name (iOS `AmbassadorSeal` / `PartnerSeal`): a
 * scalloped gold or silver badge with "A" or "P" in it.
 *
 * The web has no gradient tokens and ARCHITECTURE §8's palette is monochrome plus semantic tints,
 * so gold becomes amber and silver a neutral disc.
 *
 * It started in `features/profile` (ticket 1.7) and both stages moved it here independently: the
 * feed's cards need it (2.1) and `PersonRow` draws it on every people list (3.3). `components/` may
 * not import `features/` (`src/test/architecture.test.ts`), so this is the only home that works.
 */
const LOOK = {
  AMBASSADOR: { letter: "A", label: "Ambassador", classes: "bg-amber-500/25 text-amber-200 ring-amber-400/40" },
  PARTNER: { letter: "P", label: "Partner", classes: "bg-fill-strong text-fg-soft ring-hairline-strong" },
} as const;

export type SealRole = keyof typeof LOOK;

/** Only these two roles get a seal; anything else draws nothing (`ProfileView.swift:51-57`). */
export const sealRole = (userRole: string): SealRole | null =>
  userRole === "AMBASSADOR" || userRole === "PARTNER" ? userRole : null;

export function RoleSeal({ role, size = "md" }: { role: SealRole; size?: "sm" | "md" }) {
  const look = LOOK[role];
  const box = size === "sm" ? "h-4 w-4 text-[0.5rem]" : "h-5.5 w-5.5 text-xs";
  return (
    <span
      role="img"
      aria-label={look.label}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold ring-1 ${look.classes} ${box}`}
    >
      {look.letter}
    </span>
  );
}
