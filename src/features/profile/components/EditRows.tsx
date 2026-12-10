import Link from "next/link";
import type { ReactNode } from "react";
import { BrandIcon, type BrandName } from "~/components/ui/BrandIcon";
import { Icon, type IconName } from "~/components/ui/Icon";

/**
 * The Edit Profile screen's rows: a label, the current value, and a chevron — iOS's
 * `createEventTabStyle` row (`EditProfileView.swift`), which shows "Select" when nothing is set.
 *
 * Deliberately local to this slice rather than shared with the settings menu's `SettingsRow`
 * (ticket 1.10). Those rows always navigate and never show a value; these mostly open a picker in
 * place and always show one. The two vocabularies could be merged into `components/entity/` later —
 * noted as a follow-up rather than done here, since it would mean editing a shipped ticket's files.
 */
const ROW =
  "flex w-full items-center gap-3 rounded-2xl border border-hairline bg-glass px-4 py-3.5 text-left text-sm font-semibold text-fg transition-colors hover:bg-fill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-60";

function Glyph({ icon, brand }: { icon?: IconName; brand?: BrandName }) {
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fill text-fg-muted">
      {brand ? <BrandIcon name={brand} className="h-4 w-4" /> : icon ? <Icon name={icon} className="h-4 w-4" /> : null}
    </span>
  );
}

/** The value, or iOS's "Select" when there is none. */
function Value({ children }: { children: ReactNode }) {
  return <span className="min-w-0 shrink truncate text-right font-medium text-fg-muted">{children}</span>;
}

/**
 * A row that opens a picker. `value` null renders iOS's "Select".
 *
 * `aria-haspopup="dialog"` tells a screen-reader user that this opens something rather than going
 * somewhere, which the chevron only conveys visually.
 */
export function EditValueRow({
  label,
  value,
  icon,
  brand,
  onClick,
  disabled = false,
}: {
  label: string;
  value: string | null;
  icon?: IconName;
  brand?: BrandName;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-haspopup="dialog" className={ROW}>
      <Glyph icon={icon} brand={brand} />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <Value>{value ?? "Select"}</Value>
      <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-fg-faint" aria-hidden />
    </button>
  );
}

/** A row that goes to another page: Change Password, and Birthday when it is still available. */
export function EditLinkRow({ label, href, icon }: { label: string; href: string; icon: IconName }) {
  return (
    <Link href={href} className={ROW}>
      <Glyph icon={icon} />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-fg-faint" aria-hidden />
    </Link>
  );
}

/**
 * A row that cannot be used: the Birthday row once the one change has been spent.
 *
 * iOS greys the row to half opacity and leaves it tappable, then answers with an alert
 * (`EditProfileView.swift:281-282`). Here it is a real `disabled` button with the reason beside it,
 * so the keyboard skips it and a screen reader says why rather than offering a dead control.
 */
export function EditDisabledRow({
  label,
  icon,
  reason,
}: {
  label: string;
  icon: IconName;
  reason: string;
}) {
  return (
    <div className={`${ROW} cursor-not-allowed opacity-60`} aria-disabled>
      <Glyph icon={icon} />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <Value>{reason}</Value>
    </div>
  );
}

/** A row that only shows something: the Email row, which iOS also makes untappable. */
export function EditStaticRow({ label, value, icon }: { label: string; value: string; icon: IconName }) {
  return (
    <div className={ROW}>
      <Glyph icon={icon} />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {/* iOS truncates the email in the middle so the domain stays readable. */}
      <span className="min-w-0 shrink truncate text-right font-medium text-fg-muted" title={value}>
        {value}
      </span>
    </div>
  );
}

/** One of the screen's three headed groups: Profile Photos, Profile Info, About Me. */
export function EditSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="text-lg font-bold text-fg">{title}</h2>
      {children}
    </section>
  );
}
