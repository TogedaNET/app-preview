import { useId } from "react";
import { Card } from "./Card";
import { Icon, type IconName } from "./Icon";
import { RichText } from "./RichText";
import { TINT_DISC, type Tint } from "./tint";

export type Notice = {
  id: string;
  icon: IconName;
  tint: Tint;
  title: string;
  /** May hold **bold** runs. */
  message: string;
  action?: { label: string; onClick: () => void };
};

/**
 * iOS NoticeList: a titled list of what something involves ("Good to know" before joining), each
 * row a tinted icon, a title, a line of explanation and an optional link.
 */
export function NoticeList({
  title = "Good to know",
  notices,
  disabled = false,
}: {
  title?: string;
  notices: readonly Notice[];
  /** An action is running: the links can't be followed. */
  disabled?: boolean;
}) {
  const headingId = useId();
  if (notices.length === 0) return null;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h3 id={headingId} className="px-1 text-xs font-semibold uppercase tracking-widest text-fg-muted">
        {title}
      </h3>
      <Card as="ul" className="divide-y divide-hairline">
        {notices.map((notice) => (
          <li key={notice.id} className="flex items-start gap-3 px-4 py-3.5">
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${TINT_DISC[notice.tint]}`}>
              <Icon name={notice.icon} className="h-4.5 w-4.5" strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-fg">{notice.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-fg-muted">
                <RichText text={notice.message} />
              </p>
              {notice.action && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={notice.action.onClick}
                  className="mt-1.5 inline-flex items-center gap-0.5 rounded-md text-xs font-semibold text-fg underline-offset-2 hover:underline disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  {notice.action.label}
                  <Icon name="chevron-right" className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
              )}
            </div>
          </li>
        ))}
      </Card>
    </section>
  );
}
