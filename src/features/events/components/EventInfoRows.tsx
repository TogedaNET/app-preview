// The event's facts, in iOS's order (`AllEventTabsView`): the club, when, where, who, the check-in
// notice, who may join, and what it costs.
import type { Club, MiniUser, Post } from "~/lib/api/types";
import { Avatar } from "~/components/ui/Avatar";
import { InfoRow } from "~/components/entity/InfoRow";
import { eventPath } from "~/lib/links/urls";
import { parseDate } from "~/lib/format/dates";
import { currencySymbol } from "~/lib/format/money";
import { formatBigNumbers } from "~/lib/format/numbers";
import { ClubEventCard } from "./ClubEventCard";
import { EventCheckInRow } from "./EventCheckInRow";
import {
  eventAccessRow,
  eventDateRow,
  eventLocationRow,
  eventPriceRow,
  marksOtherPeople,
  participantsSubtitle,
  participantsTitle,
} from "../logic/rows";

/** The first four faces, overlapping, then how many more there are (iOS's participant stack). */
function AvatarStack({ participants, count }: { participants: MiniUser[]; count: number }) {
  const shown = participants.slice(0, 4);
  if (shown.length === 0) return null;
  const more = count - shown.length;
  return (
    <span className="flex shrink-0 items-center -space-x-3" aria-hidden>
      {shown.map((person) => (
        <Avatar
          key={person.id}
          src={person.profilePhotos[0]}
          name={person.firstName}
          size={32}
          decorative
          className="ring-2 ring-canvas"
        />
      ))}
      {more > 0 && (
        <span className="inline-flex h-8 items-center justify-center rounded-full bg-fill-strong px-2 text-xs font-semibold text-fg-soft ring-2 ring-canvas">
          +{formatBigNumbers(more)}
        </span>
      )}
    </span>
  );
}

export function EventInfoRows({
  event,
  club,
  participants,
  participantsCount,
  mutuals,
  waiting,
  exactVenue,
  now,
}: {
  event: Post;
  club: Club | null;
  participants: MiniUser[];
  participantsCount: number;
  mutuals: number | null;
  waiting: number;
  exactVenue: boolean;
  now: Date;
}) {
  const date = eventDateRow(parseDate(event.fromDate), parseDate(event.toDate), now);
  const place = eventLocationRow(event.location, exactVenue);
  const access = eventAccessRow(event.accessibility, event.askToJoin);
  const price = eventPriceRow({ ...event, currencySymbol: currencySymbol(event.currency) });
  const hasPoint = event.location.latitude !== 0 || event.location.longitude !== 0;

  return (
    <div className="flex flex-col gap-2.5">
      {event.clubId && <ClubEventCard club={club} clubId={event.clubId} requiredTiers={event.requiredTiers} />}

      <InfoRow icon="calendar" title={date.title} subtitle={date.subtitle} />

      <InfoRow
        icon="map-pin"
        title={place.title}
        subtitle={place.subtitle}
        href={
          exactVenue && hasPoint
            ? `https://www.google.com/maps/dir/?api=1&destination=${event.location.latitude},${event.location.longitude}`
            : undefined
        }
        external
      />

      <InfoRow
        icon="user-group"
        title={participantsTitle(participantsCount, event.maximumPeople)}
        // Mutuals are only known for a signed-in visitor; without them the line is the waiting half.
        subtitle={mutuals === null ? (waiting > 0 ? `${formatBigNumbers(waiting)} Waiting` : undefined) : participantsSubtitle(mutuals, waiting)}
        href={`${eventPath(event.id)}/participants`}
        trailing={<AvatarStack participants={participants} count={participantsCount} />}
      />

      {event.needsLocationalConfirmation && (
        <EventCheckInRow
          hostFirstName={event.owner.firstName}
          marksOthers={marksOtherPeople(event.currentUserRole)}
        />
      )}

      <InfoRow icon="globe-alt" title={access.title} subtitle={access.subtitle} />

      <InfoRow icon="ticket" title={price.title} subtitle={price.subtitle} />
    </div>
  );
}
