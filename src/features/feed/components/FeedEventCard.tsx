"use client";

import type { ReactNode } from "react";
import { Avatar } from "~/components/ui/Avatar";
import { Divider } from "~/components/ui/Divider";
import { RoleSeal, sealRole } from "~/components/ui/RoleSeal";
import type { MenuItem } from "~/components/ui/Menu";
import type { FeedEvent } from "~/lib/app-api/types/feed";
import { eventPath } from "~/lib/links/urls";
import { directionsUrl } from "~/lib/links/maps";
import { directionsAllowed, joinIconFilled } from "../logic/cards";
import { eventTags } from "../logic/tags";
import { CardTags } from "./CardTags";
import {
  FeedCardAction,
  FeedCardActions,
  FeedCardDirections,
  FeedCardHeader,
  FeedCardPhoto,
  FeedCardShell,
} from "./FeedCard";

/** What the join button is called, by where the viewer stands (iOS leaves it to the icon alone). */
function joinLabel(event: FeedEvent): string {
  if (event.isOwner) return "Manage your event";
  if (event.currentUserStatus === "PARTICIPATING") return "Joined";
  if (event.currentUserStatus === "IN_QUEUE") return "Requested";
  return "Join";
}

/**
 * An event in the feed (iOS `PostCell`): the host, the photo that links to the event, then join,
 * directions, share and save, and the chips.
 *
 * Nothing here decides anything: the feed owns the sheets and the saving, so one card can be drawn
 * in the Events feed and the same one under a friend's name.
 */
export function FeedEventCard({
  event,
  onJoin,
  onShare,
  onSave,
  busy = false,
  above,
}: {
  event: FeedEvent;
  onJoin: (event: FeedEvent) => void;
  onShare: (event: FeedEvent) => void;
  onSave: (event: FeedEvent) => void;
  /** This card's sheet is being prepared: the join icon spins and further presses do nothing. */
  busy?: boolean;
  /** A friend's activity line, above the card inside the same frame (iOS `ActivityPostCell`). */
  above?: ReactNode;
}) {
  const seal = sealRole(event.owner.role ?? "");
  // 2.5 adds Report here; it owns the reporting flow, so this menu ships with Share alone.
  const menu: MenuItem[] = [
    { label: "Share via", icon: "paper-airplane", onSelect: () => onShare(event) },
  ];

  return (
    <FeedCardShell>
      {above !== undefined && (
        <>
          {above}
          <Divider />
        </>
      )}
      <FeedCardHeader
        avatar={<Avatar src={event.owner.photo} name={`${event.owner.firstName} ${event.owner.lastName}`} size={50} decorative />}
        title={event.title}
        subtitle={
          <>
            <span className="truncate">
              {event.owner.firstName} {event.owner.lastName}
            </span>
            {seal && <RoleSeal role={seal} size="sm" />}
          </>
        }
        menu={menu}
      />
      <FeedCardPhoto href={eventPath(event.id)} image={event.image} label={event.title} />
      <FeedCardActions>
        <FeedCardAction
          icon="user-group"
          label={joinLabel(event)}
          active={joinIconFilled(event.currentUserStatus)}
          busy={busy}
          onClick={() => onJoin(event)}
        />
        <FeedCardDirections
          href={event.coords ? directionsUrl(event.coords.latitude, event.coords.longitude) : null}
          disabled={!directionsAllowed(event)}
        />
        <FeedCardAction icon="paper-airplane" label="Share" onClick={() => onShare(event)} />
        <span className="ml-auto">
          <FeedCardAction
            icon="bookmark"
            label={event.savedByCurrentUser ? "Saved" : "Save"}
            active={event.savedByCurrentUser}
            filled={event.savedByCurrentUser}
            onClick={() => onSave(event)}
          />
        </span>
      </FeedCardActions>
      <CardTags tags={eventTags(event, new Date())} />
    </FeedCardShell>
  );
}
