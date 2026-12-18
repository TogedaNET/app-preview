"use client";

import { useEffect, useMemo, useState } from "react";
import { ActionRow } from "~/components/ui/ActionRow";
import { type CalendarEvent, googleCalendarUrl, icsFile } from "~/lib/links/calendar";
import { icsFileName } from "../logic/calendar";

/**
 * The two ways to save an event: Google Calendar's own form (iOS
 * `createGoogleCalendarEventWeb`) and an .ics file, which stands in for iOS's EventKit sheet —
 * Apple Calendar, Outlook and the rest read it. Nothing renders for an event with no start date.
 */
export function CalendarRows({ event }: { event: CalendarEvent }) {
  const [icsUrl, setIcsUrl] = useState<string | null>(null);
  const { id, title, location, fromDate, toDate, description } = event;

  const googleUrl = useMemo(
    () => googleCalendarUrl({ id, title, location, fromDate, toDate, description }),
    [id, title, location, fromDate, toDate, description],
  );
  const ics = useMemo(
    () => icsFile({ id, title, location, fromDate, toDate, description }, new Date()),
    [id, title, location, fromDate, toDate, description],
  );

  // The file as a download link, freed when this row goes away.
  useEffect(() => {
    if (!ics) return;
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    setIcsUrl(url);
    return () => {
      URL.revokeObjectURL(url);
      setIcsUrl(null);
    };
  }, [ics]);

  if (!googleUrl) return null;

  return (
    <>
      <ActionRow icon="calendar" title="Open in Google Calendar" subtitle="Save & get reminders" href={googleUrl} />
      {icsUrl && (
        <ActionRow
          icon="arrow-down-tray"
          title="Download .ics"
          subtitle="Apple Calendar, Outlook and others"
          href={icsUrl}
          download={icsFileName(title)}
        />
      )}
    </>
  );
}
