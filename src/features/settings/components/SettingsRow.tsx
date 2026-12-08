import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "~/components/ui/Icon";

/**
 * One row of the settings menu, in the three forms iOS's `SettingsLabel` has: a page to push, a link
 * that leaves the app (ending in iOS's `opensOutside` arrow), and a plain button.
 *
 * iOS draws a white glyph on a coloured rounded square — iOS Settings' rainbow. Not copied: the
 * design system is monochrome with semantic tints, and SwiftUI layout is never copied literally. The
 * chip here is the one the shipped Log out row already draws, so the new rows match it. `tone`
 * "danger" is for Delete Account, whose title iOS tints red.
 */
const ROW =
  "flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-semibold transition-colors hover:bg-fill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus";

const TONES = {
  default: { text: "text-fg", chip: "bg-fill text-fg-muted" },
  danger: { text: "text-red-300", chip: "bg-red-500/15 text-red-300" },
} as const;

type Tone = keyof typeof TONES;

function Body({ icon, label, tone, trailing }: { icon: IconName; label: string; tone: Tone; trailing?: ReactNode }) {
  return (
    <>
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${TONES[tone].chip}`}>
        <Icon name={icon} className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {trailing}
    </>
  );
}

export function SettingsLinkRow({
  href,
  icon,
  label,
  tone = "default",
}: {
  href: string;
  icon: IconName;
  label: string;
  tone?: Tone;
}) {
  return (
    <li className="border-b border-hairline last:border-0">
      <Link href={href} className={`${ROW} ${TONES[tone].text}`}>
        <Body
          icon={icon}
          label={label}
          tone={tone}
          trailing={<Icon name="chevron-right" className="h-4 w-4 shrink-0 text-fg-faint" aria-hidden />}
        />
      </Link>
    </li>
  );
}

/**
 * A row that leaves the site: Togeda's own pages and the two `mailto:` rows. `rel` is the full set
 * for a `target="_blank"` link; these are first-party links, so the off-platform guard (which is for
 * links people write) does not apply to them — see `lib/config/off-platform-links.ts`.
 */
export function SettingsExternalRow({
  href,
  icon,
  label,
  newTab = true,
}: {
  href: string;
  icon: IconName;
  label: string;
  newTab?: boolean;
}) {
  return (
    <li className="border-b border-hairline last:border-0">
      <a
        href={href}
        {...(newTab ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}
        className={`${ROW} ${TONES.default.text}`}
      >
        <Body
          icon={icon}
          label={label}
          tone="default"
          trailing={
            newTab ? (
              <Icon name="arrow-top-right-on-square" className="h-4 w-4 shrink-0 text-fg-faint" aria-hidden />
            ) : undefined
          }
        />
      </a>
    </li>
  );
}

/** The card the rows sit in: a flush list, hairline-divided, as iOS's inset grouped section is. */
export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`settings-${title.toLowerCase().replace(/\s+/g, "-")}`}>
      <h2
        id={`settings-${title.toLowerCase().replace(/\s+/g, "-")}`}
        className="mb-2 px-1 text-xs font-semibold uppercase tracking-widest text-fg-muted"
      >
        {title}
      </h2>
      <ul className="overflow-hidden rounded-2xl border border-hairline bg-glass">{children}</ul>
    </section>
  );
}

/**
 * A row that acts in place rather than going anywhere: Log out. `busy` swaps the chip's icon for a
 * spinner, which the caller supplies so this file stays free of client-only imports.
 */
export function SettingsButtonRow({
  icon,
  label,
  onClick,
  busy = false,
  chip,
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  busy?: boolean;
  chip?: ReactNode;
}) {
  return (
    <li className="border-b border-hairline last:border-0">
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        aria-busy={busy || undefined}
        className={`${ROW} ${TONES.default.text} disabled:opacity-60`}
      >
        {chip ? (
          <>
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${TONES.default.chip}`}>
              {chip}
            </span>
            <span className="min-w-0 flex-1 truncate">{label}</span>
          </>
        ) : (
          <Body icon={icon} label={label} tone="default" />
        )}
      </button>
    </li>
  );
}
