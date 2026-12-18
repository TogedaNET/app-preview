"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ICON_BUTTON } from "~/components/layout/BackButton";
import { TopBar } from "~/components/layout/TopBar";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { ConfirmDialog } from "~/components/ui/ConfirmDialog";
import { Icon } from "~/components/ui/Icon";
import { Menu, type MenuItem } from "~/components/ui/Menu";
import { ClubCard } from "~/features/feed/components/ClubCard";
import { EventCard } from "~/features/feed/components/EventCard";
import { ReportSheet } from "~/features/reports/components/ReportSheet";
import { ShareSheet } from "~/features/sharing/components/ShareSheet";
import type { UserInfo } from "~/lib/api/types";
import type { UserProfileResponse } from "~/lib/app-api/types/users";
import { shareUrl, userPath } from "~/lib/links/urls";
import {
  meQuery,
  userBadgesQuery,
  userClubsQuery,
  userEventsQuery,
  userQuery,
  userStatsQuery,
} from "~/lib/query/users";
import { useSession } from "~/lib/session/SessionProvider";
import { useFriendship } from "../hooks/useFriendship";
import { lockedEventsMessage } from "../logic/friendship";
import { AboutCard } from "./AboutCard";
import { AppBlockedTag } from "./AppBlockedTag";
import { CoveredProfile } from "./CoveredProfile";
import { FriendshipActions } from "./FriendshipActions";
import { PrivateStrip } from "./PrivateStrip";
import { ProfileHeader } from "./ProfileHeader";
import { ProfileSkeleton } from "./ProfileSkeleton";
import { ProfileStrip } from "./ProfileStrip";

/**
 * Somebody else's profile (iOS `UserProfileView`).
 *
 * The same pieces as your own, with the friendship buttons where Edit and Wallet are, and four ways
 * the whole thing can be covered instead. The top bar carries iOS's ellipsis menu: Share, Report
 * (ticket 2.5) and Block.
 */
export function UserProfile({ userId }: { userId: string }) {
  const enabled = useSession().status === "signedIn";
  const profile = useQuery({ ...userQuery(userId), enabled });
  const me = useQuery({ ...meQuery(), enabled });

  const friendship = useFriendship(userId);
  const [sharing, setSharing] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [reporting, setReporting] = useState(false);

  const data = profile.data;
  const name = data?.state === "visible" ? `${data.user.firstName} ${data.user.lastName}`.trim() : "";

  const items: readonly MenuItem[] = [
    { label: "Share via", icon: "share", onSelect: () => setSharing(true) },
    // Reporting needs no profile data of its own, so it is offered even while the profile loads.
    { label: "Report", icon: "flag", onSelect: () => setReporting(true) },
    {
      label: "Block",
      icon: "no-symbol",
      onSelect: () => setBlocking(true),
      // Also while one is in flight: the confirmation closes on press, so re-opening the
      // menu before the answer lands would send a second block.
      disabled: data?.state !== "visible" || friendship.pending === "block",
    },
  ];

  const menu = (
    <div className="ml-auto">
      <Menu
        items={items}
        align="end"
        trigger={(props) => (
          <button {...props} aria-label="More" className={ICON_BUTTON}>
            <Icon name="ellipsis-horizontal" className="h-6 w-6" strokeWidth={2} />
          </button>
        )}
      />
    </div>
  );

  return (
    <>
      <TopBar title={name === "" ? "Profile" : name} back="/" actions={menu} />

      <div className="pb-6">
        {friendship.error && <Banner tone="error">{friendship.error}</Banner>}

        {profile.isError ? (
          <Banner
            tone="error"
            title="We couldn't load this profile."
            action={
              <Button variant="secondary" size="sm" onClick={() => void profile.refetch()}>
                Try again
              </Button>
            }
          >
            Check your connection and try again.
          </Banner>
        ) : data === undefined ? (
          <ProfileSkeleton label="Loading this profile" />
        ) : data.state === "covered" ? (
          <CoveredProfile reason={data.reason} />
        ) : (
          <VisibleProfile profile={data} viewer={me.data ?? null} />
        )}
      </div>

      {sharing && (
        <ShareSheet title="Share profile" url={shareUrl("user", userId)} onClose={() => setSharing(false)} />
      )}

      {reporting && <ReportSheet kind="user" id={userId} onClose={() => setReporting(false)} />}

      {blocking && (
        <ConfirmDialog
          title={`Are you sure you want to block ${name}?`}
          message="They won't be able to reach you, and neither of you will see the other's profile."
          confirmLabel="Block"
          cancelLabel="Cancel"
          destructive
          onConfirm={() => {
            friendship.run("block");
            setBlocking(false);
          }}
          onCancel={() => setBlocking(false)}
        />
      )}
    </>
  );
}

/**
 * The profile of somebody who has one to show.
 *
 * Its own component so that the profile is a parameter: the covered cases and the loading state
 * never reach here, and nothing has to re-establish that there is a person to draw.
 *
 * Each part reads on its own and appears when its answer lands, as iOS's task group does
 * (`UserProfileView.swift:1019-1105`). A strip is drawn only while loading, when it has rows, or
 * when it failed — iOS's own rule (`:393-399`): another person's empty list is not worth a row, and
 * there is nothing to offer them in its place.
 */
function VisibleProfile({
  profile,
  viewer,
}: {
  profile: Extract<UserProfileResponse, { state: "visible" }>;
  viewer: UserInfo | null;
}) {
  const user = profile.user;
  const stats = useQuery(userStatsQuery(user.id));
  const badges = useQuery(userBadgesQuery(user.id));
  const events = useQuery({ ...userEventsQuery(user.id), enabled: !profile.eventsLocked });
  const clubs = useQuery({ ...userClubsQuery(user.id), enabled: !profile.clubsLocked });

  const name = `${user.firstName} ${user.lastName}`.trim();
  const showEvents = events.isPending || events.isError || (events.data?.items.length ?? 0) > 0;
  const showClubs = clubs.isPending || clubs.isError || (clubs.data?.items.length ?? 0) > 0;

  return (
    <>
      <ProfileHeader
        user={user}
        age={user.age}
        label={name}
        stats={stats.data ?? null}
        statsPending={stats.isPending}
        mutuals={stats.data?.mutuals ?? null}
        lockedEvents={profile.eventsLocked ? lockedEventsMessage(user.firstName) : null}
        tag={user.userRole === "BLOCKED" ? <AppBlockedTag /> : undefined}
        actions={<FriendshipActions user={user} viewerGender={viewer?.gender ?? null} />}
      />

      <AboutCard user={user} badges={badges.data?.badges ?? []} />

      {profile.eventsLocked ? (
        <PrivateStrip kind="events" />
      ) : (
        showEvents && (
          <ProfileStrip
            title="Events"
            count={events.data?.listCount ?? 0}
            viewAllHref={`${userPath(user.id)}/events`}
            loading={events.isPending}
            failed={events.isError}
            onRetry={() => void events.refetch()}
            failedMessage={`We couldn't load ${user.firstName}'s events.`}
            items={(events.data?.items ?? []).map((event) => ({
              key: event.id,
              card: <EventCard event={event} viewerId={viewer?.id ?? ""} />,
            }))}
          />
        )
      )}

      {profile.clubsLocked ? (
        <PrivateStrip kind="clubs" />
      ) : (
        showClubs && (
          <ProfileStrip
            title="Clubs"
            count={clubs.data?.listCount ?? 0}
            viewAllHref={`${userPath(user.id)}/clubs`}
            loading={clubs.isPending}
            failed={clubs.isError}
            onRetry={() => void clubs.refetch()}
            failedMessage={`We couldn't load ${user.firstName}'s clubs.`}
            items={(clubs.data?.items ?? []).map((club) => ({
              key: club.id,
              card: <ClubCard club={club} />,
            }))}
          />
        )
      )}
    </>
  );
}
