import type { ClubCardData } from "~/lib/app-api/types/users";
import { formatBigNumbers } from "~/lib/format/numbers";
import { clubPath } from "~/lib/links/urls";
import { CardFact, PhotoCardFrame } from "./parts";

/** "PUBLIC" → "Public", as Swift's `.capitalized` writes it (`GroupComponent.swift:66`). */
const accessibilityLabel = (value: ClubCardData["accessibility"]): string =>
  value.charAt(0) + value.slice(1).toLowerCase();

/**
 * A club as a compact photo card (iOS `GroupComponent`): "Admin" when the viewer runs it, the
 * owner's name, the title, then how you get in, how many are in, and where it is.
 *
 * The shared card of ARCHITECTURE §10: the profile's Clubs strip uses it now, the feed (2.2) and
 * the user-clubs list (1.9) later. A whole `ClubDto` satisfies `ClubCardData`.
 */
export function ClubCard({ club }: { club: ClubCardData }) {
  return (
    <PhotoCardFrame href={clubPath(club.id)} image={club.image} label={club.title}>
      {club.currentUserRole === "ADMIN" && <span className="text-xs font-semibold text-fg-soft">Admin</span>}
      <span className="truncate text-xs font-semibold text-fg-soft">
        {club.owner.firstName} {club.owner.lastName}
      </span>
      <span className="line-clamp-2 text-sm font-bold text-fg">{club.title}</span>
      <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
        <CardFact icon="eye">{club.askToJoin ? "Ask to join" : accessibilityLabel(club.accessibility)}</CardFact>
        <CardFact icon="users">{formatBigNumbers(club.membersCount)}</CardFact>
      </span>
      <CardFact icon="map-pin">{club.location.name}</CardFact>
    </PhotoCardFrame>
  );
}
