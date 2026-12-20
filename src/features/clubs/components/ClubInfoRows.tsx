// The club's facts, in iOS's order (`MainClubView` puts the place and the access under the title):
// where it is, who may join, and when it was founded.
import type { Club } from "~/lib/api/types";
import { InfoRow } from "~/components/entity/InfoRow";
import DateFormatter from "~/components/entity/DateFormatter";
import { clubAccessRow, clubLocationRow } from "../logic/rows";

export function ClubInfoRows({ club, exactVenue }: { club: Club; exactVenue: boolean }) {
  const place = clubLocationRow(club.location, exactVenue);
  const access = clubAccessRow(club.accessibility, club.askToJoin);
  const hasPoint = club.location.latitude !== 0 || club.location.longitude !== 0;

  return (
    <div className="flex flex-col gap-2.5">
      <InfoRow
        icon="map-pin"
        title={place.title}
        subtitle={place.subtitle}
        href={
          exactVenue && hasPoint
            ? `https://www.google.com/maps/dir/?api=1&destination=${club.location.latitude},${club.location.longitude}`
            : undefined
        }
        external
      />

      <InfoRow icon="globe-alt" title={access.title} subtitle={access.subtitle} />

      <InfoRow icon="calendar" title="Founded" subtitle={<DateFormatter iso={club.createdAt} />} />
    </div>
  );
}
