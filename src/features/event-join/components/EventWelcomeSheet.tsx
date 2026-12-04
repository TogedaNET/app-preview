"use client";

import { useEffect, useState } from "react";
import type { EventViewer } from "~/lib/app-api/types/events";
import { googleCalendarUrl, icsFile } from "~/lib/links/calendar";
import { shareUrl } from "~/lib/links/urls";
import { welcomeDateLines } from "../logic/dates";
import { Card } from "~/components/ui/Card";
import { Divider } from "~/components/ui/Divider";
import { Icon, type IconName } from "~/components/ui/Icon";
import { Sheet } from "~/components/ui/Sheet";
import { SuccessCheck } from "~/components/ui/SuccessCheck";

/** Shows the details 2 s after the checkmark (iOS: the animation, then a short hold), at once with reduced motion. */
function useDetailsShown(): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let reduced = false;
    try {
      reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      // older browsers: animate
    }
    if (reduced) {
      setShown(true);
      return;
    }
    const id = setTimeout(() => setShown(true), 2000);
    return () => clearTimeout(id);
  }, []);
  return shown;
}

function InfoRow({ icon, title, subtitle }: { icon: IconName; title: string; subtitle: string }) {
  return (
    <div className="flex items-center gap-3">
      <Icon name={icon} className="h-6 w-6 shrink-0 text-fg-muted" />
      <div className="min-w-0">
        <p className="text-sm font-semibold text-fg">{title}</p>
        <p className="text-xs font-semibold text-fg-muted">{subtitle}</p>
      </div>
    </div>
  );
}

function ActionRow({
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
  const cls =
    "flex w-full items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-glass focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";
  if (href) {
    return (
      <a
        href={href}
        download={download}
        target={download ? undefined : "_blank"}
        rel={download ? undefined : "noopener noreferrer"}
        className={cls}
      >
        {body}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cls}>
      {body}
    </button>
  );
}

/**
 * After a successful join (iOS JoinEventWelcomeView): a checkmark, then the event with its date and
 * place, saving it to a calendar, and sharing it. Apple Calendar becomes an .ics file and sharing
 * into Togeda chats becomes a link (the web has no chats).
 */
export function EventWelcomeSheet({
  event,
  onClose,
  onToast,
}: {
  event: EventViewer;
  onClose: () => void;
  onToast: (message: string) => void;
}) {
  const shown = useDetailsShown();
  const [icsUrl, setIcsUrl] = useState<string | null>(null);
  const now = new Date();
  const dates = welcomeDateLines(event.fromDate, event.toDate, now);
  const locationName = event.venue?.name ?? event.place;
  const calendarEvent = {
    id: event.id,
    title: event.title,
    location: locationName,
    fromDate: event.fromDate,
    toDate: event.toDate,
    description: event.description,
  };
  const googleUrl = googleCalendarUrl(calendarEvent);

  // The .ics file as a download link, freed when the sheet closes.
  useEffect(() => {
    const text = icsFile(calendarEvent, new Date());
    if (!text) return;
    const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
    setIcsUrl(url);
    return () => URL.revokeObjectURL(url);
    // Built once per event.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.id]);

  async function share() {
    const url = shareUrl("event", event.id);
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: event.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      onToast("Link copied");
    } catch {
      // The share dialog was dismissed, or the clipboard refused.
    }
  }

  return (
    <Sheet title="You successfully joined the event!" hideTitle onClose={onClose}>
      {!shown ? (
        <div role="status" className="flex flex-col items-center gap-4 py-14 text-center">
          <SuccessCheck />
          <p className="text-xl font-bold text-fg">You successfully joined the event!</p>
        </div>
      ) : (
        <div className="flex flex-col gap-5 motion-safe:transition-opacity motion-safe:duration-500 motion-safe:starting:opacity-0">
          <div className="flex flex-col items-center gap-2 text-center">
            {event.image ? (
              <img
                src={event.image}
                alt=""
                width={150}
                height={200}
                decoding="async"
                className="h-50 w-37.5 rounded-xl bg-fill-strong object-cover"
              />
            ) : null}
            <p className="mt-2 text-xl font-bold text-fg">{event.title}</p>
          </div>

          <Card padding="md" className="flex flex-col gap-3">
            <InfoRow icon="calendar" title={dates.title} subtitle={dates.subtitle} />
            <Divider className="ml-9" />
            <InfoRow icon="map-pin" title={event.place || locationName} subtitle={event.venue?.address ?? locationName} />
          </Card>

          {googleUrl && (
            <section className="flex flex-col gap-2">
              <h3 className="px-1 text-sm font-semibold text-fg">Save in your calendar so you don&apos;t forget</h3>
              <Card className="p-2">
                <ActionRow icon="calendar" title="Open in Google Calendar" subtitle="Save & get reminders" href={googleUrl} />
                {icsUrl && (
                  <ActionRow
                    icon="arrow-down-tray"
                    title="Download .ics"
                    subtitle="Apple Calendar, Outlook and others"
                    href={icsUrl}
                    download={`${event.title.replace(/[^\w\- ]+/g, "").trim() || "event"}.ics`}
                  />
                )}
              </Card>
            </section>
          )}

          <section className="flex flex-col gap-2">
            <h3 className="px-1 text-sm font-semibold text-fg">Share with your friends</h3>
            <Card className="p-2">
              <ActionRow icon="share" title="Share link" subtitle="Send this event to your friends" onClick={() => void share()} />
            </Card>
          </section>
        </div>
      )}
    </Sheet>
  );
}
