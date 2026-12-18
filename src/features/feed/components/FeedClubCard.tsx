"use client";

import type { ReactNode } from "react";
import { Avatar } from "~/components/ui/Avatar";
import { Divider } from "~/components/ui/Divider";
import type { MenuItem } from "~/components/ui/Menu";
import type { FeedClub } from "~/lib/app-api/types/feed";
import { clubPath } from "~/lib/links/urls";
import { directionsUrl } from "~/lib/links/maps";
import { clubCardAction, joinIconFilled } from "../logic/cards";
import { clubTags } from "../logic/tags";
import { CardTags } from "./CardTags";
import {
  FeedCardAction,
  FeedCardActionLink,
  FeedCardActions,
  FeedCardDirections,
  FeedCardHeader,
  FeedCardPhoto,
  FeedCardShell,
} from "./FeedCard";

/** The first two members' photos, stacked (iOS `ClubCell`); a neutral disc when there are none. */
function MemberAvatars({ club }: { club: FeedClub }) {
  if (club.members.length === 0) return <Avatar name="" size={50} decorative />;
  return (
    <span className="flex shrink-0 -space-x-4">
      {club.members.map((member) => (
        <Avatar
          key={member.id}
          src={member.photo}
          name={member.firstName}
          size={50}
          decorative
          className="ring-2 ring-canvas"
        />
      ))}
    </span>
  );
}

function joinLabel(club: FeedClub): string {
  if (club.status.isOwner) return "Open your club";
  if (club.status.currentUserStatus === "PARTICIPATING") return club.status.hasTiers ? "Your membership" : "Member";
  if (club.status.currentUserStatus === "IN_QUEUE") return "Requested";
  return "Join";
}

/**
 * A club in the feed (iOS `ClubCell`): its first members, the photo that links to the club, then
 * join, directions and share — no bookmark, because clubs cannot be saved — and the chips.
 *
 * The owner's join icon is a link to their club, exactly as iOS makes it a NavigationLink.
 */
export function FeedClubCard({
  club,
  onJoin,
  onShare,
  busy = false,
  above,
}: {
  club: FeedClub;
  onJoin: (club: FeedClub) => void;
  onShare: (club: FeedClub) => void;
  busy?: boolean;
  above?: ReactNode;
}) {
  // 2.5 adds Report here; it owns the reporting flow, so this menu ships with Share alone.
  const menu: MenuItem[] = [{ label: "Share via", icon: "paper-airplane", onSelect: () => onShare(club) }];
  const isOwner = clubCardAction(club.status) === "page";

  return (
    <FeedCardShell>
      {above !== undefined && (
        <>
          {above}
          <Divider />
        </>
      )}
      <FeedCardHeader
        avatar={<MemberAvatars club={club} />}
        title={club.title}
        subtitle={<span className="truncate">{club.memberCountLabel}</span>}
        menu={menu}
      />
      <FeedCardPhoto href={clubPath(club.id)} image={club.image} label={club.title} />
      <FeedCardActions>
        {isOwner ? (
          <FeedCardActionLink href={clubPath(club.id)} icon="user-group" label={joinLabel(club)} />
        ) : (
          <FeedCardAction
            icon="user-group"
            label={joinLabel(club)}
            active={joinIconFilled(club.status.currentUserStatus)}
            busy={busy}
            onClick={() => onJoin(club)}
          />
        )}
        <FeedCardDirections href={directionsUrl(club.coords.latitude, club.coords.longitude)} disabled={false} />
        <FeedCardAction icon="paper-airplane" label="Share" onClick={() => onShare(club)} />
      </FeedCardActions>
      <CardTags tags={clubTags(club)} />
    </FeedCardShell>
  );
}
