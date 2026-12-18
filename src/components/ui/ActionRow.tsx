import { Icon, type IconName } from "./Icon";

const ROW =
  "flex w-full items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-glass focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";

/**
 * A row that does something: an icon disc, a title and subtitle, and a chevron (iOS's grouped list
 * rows). Either a link — `download` makes it save the file instead of opening a tab — or a button.
 */
export function ActionRow({
  icon,
  title,
  subtitle,
  href,
  download,
  onClick,
}: {
  icon: IconName;
  title: string;
  subtitle: string;
  href?: string;
  /** The filename to save `href` as (a blob URL); without it a link opens in a new tab. */
  download?: string;
  onClick?: () => void;
}) {
  const body = (
    <>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-fill-strong text-fg">
        <Icon name={icon} className="h-4.5 w-4.5" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-sm font-semibold text-fg">{title}</span>
        <span className="block text-xs text-fg-muted">{subtitle}</span>
      </span>
      <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-fg-faint" strokeWidth={2} />
    </>
  );
  if (href) {
    return (
      <a
        href={href}
        download={download}
        target={download ? undefined : "_blank"}
        rel={download ? undefined : "noopener noreferrer"}
        className={ROW}
      >
        {body}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} className={ROW}>
      {body}
    </button>
  );
}
