"use client";

import { useEffect, useState } from "react";
import { InfoRow } from "~/components/entity/InfoRow";
import { checkInRow, checkInWithoutLocation } from "../logic/rows";

/**
 * The check-in notice on an event that needs one. A participant whose browser has location blocked
 * can't check themselves in, so they're told to ask the host instead (iOS `LocationOffBubble`).
 *
 * The permission is only read, never asked for: `permissions.query` doesn't prompt, and the page
 * must not (ARCHITECTURE: geolocation only after a user action). Until the answer comes back — or
 * where the browser can't answer — the ordinary notice shows, which is what iOS does while the
 * status is undetermined.
 */
export function EventCheckInRow({ hostFirstName, marksOthers }: { hostFirstName: string; marksOthers: boolean }) {
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    if (marksOthers || !navigator.permissions?.query) return;
    let live = true;
    navigator.permissions
      .query({ name: "geolocation" })
      .then((status) => {
        if (live) setDenied(status.state === "denied");
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [marksOthers]);

  if (denied) {
    const [before, name, after] = checkInWithoutLocation(hostFirstName);
    return (
      <InfoRow
        icon="map-pin"
        warning
        title="Location is off"
        subtitle={
          <>
            {before}
            <span className="font-bold text-fg">{name}</span>
            {after}
          </>
        }
      />
    );
  }

  const row = checkInRow();
  return <InfoRow icon="check-circle" warning title={row.title} subtitle={row.subtitle} />;
}
