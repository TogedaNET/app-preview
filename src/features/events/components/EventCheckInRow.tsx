"use client";

import { useLocationDenied } from "~/hooks/useLocationDenied";
import { InfoRow } from "~/components/entity/InfoRow";
import { checkInRow, checkInWithoutLocation } from "../logic/rows";

/**
 * The check-in notice on an event that needs one. A participant whose browser has location blocked
 * can't check themselves in, so they're told to ask the host instead (iOS `LocationOffBubble`).
 * A host or co-host marks other people as arrived, so they are never asked.
 */
export function EventCheckInRow({ hostFirstName, marksOthers }: { hostFirstName: string; marksOthers: boolean }) {
  const denied = useLocationDenied(!marksOthers);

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
