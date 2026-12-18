import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "~/components/ui/Icon";

/**
 * One fact about an entity, as iOS's `normalTagRectangleStyle` rows read: an icon, a bold line, a
 * grey line under it, and whatever belongs at the end. A row with `href` is a link and shows a
 * chevron; one without is just a card, so nothing looks tappable that isn't.
 */
export function InfoRow({
  icon,
  title,
  subtitle,
  href,
  external = false,
  trailing,
  warning = false,
  children,
}: {
  icon: IconName;
  title: ReactNode;
  subtitle?: ReactNode;
  href?: string;
  /** `href` leads off the site (directions on Google Maps): a new tab, not a route. */
  external?: boolean;
  trailing?: ReactNode;
  /** The check-in row, which iOS outlines in orange. */
  warning?: boolean;
  /** Anything under the two lines, inside the same card (the allowed tiers). */
  children?: ReactNode;
}) {
  const body = (
    <>
      <span className="flex items-start gap-2.5">
        <Icon name={icon} className="mt-0.5 h-5 w-5 shrink-0 text-fg-soft" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold wrap-break-word text-fg">{title}</span>
          {subtitle && (
            <span className="mt-1 block text-xs font-bold wrap-break-word text-fg-muted">{subtitle}</span>
          )}
        </span>
        {trailing}
        {href && <Icon name="chevron-right" className="mt-1 h-4 w-4 shrink-0 text-fg-faint" strokeWidth={2} />}
      </span>
      {children}
    </>
  );

  // The same card as `Card padding="md" blur`, written out so a link and a plain row share it.
  const look = `block rounded-2xl border bg-glass p-4 backdrop-blur-sm ${warning ? "border-amber-500/70" : "border-hairline"}`;

  if (!href) return <div className={look}>{body}</div>;
  const linkLook = `${look} transition-colors hover:bg-fill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus`;
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={linkLook}>
        {body}
      </a>
    );
  }
  return (
    <Link href={href} className={linkLook}>
      {body}
    </Link>
  );
}
