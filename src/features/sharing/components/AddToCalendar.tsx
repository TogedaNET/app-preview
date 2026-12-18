"use client";

import { useState } from "react";
import { Button } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { Icon } from "~/components/ui/Icon";
import { Sheet } from "~/components/ui/Sheet";
import type { CalendarEvent } from "~/lib/links/calendar";
import { hasCalendarEntry } from "../logic/calendar";
import { CalendarRows } from "./CalendarRows";

/**
 * Saving an event to a calendar, from the event page's date row (iOS makes the whole row the
 * button, which a mouse or a screen reader can't discover, so the web labels it). The sheet is
 * iOS's "Select Calendar" dialog; the web always offers both rows, because a browser can't be
 * asked which apps are installed.
 */
export function AddToCalendar({ event }: { event: CalendarEvent }) {
  const [open, setOpen] = useState(false);
  if (!hasCalendarEntry(event)) return null;

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} className="mt-2.5">
        <Icon name="calendar" className="h-4.5 w-4.5" strokeWidth={2} />
        Add to calendar
      </Button>
      {open && (
        <Sheet title="Select Calendar" onClose={() => setOpen(false)} size="sm">
          <Card className="p-2">
            <CalendarRows event={event} />
          </Card>
        </Sheet>
      )}
    </>
  );
}
