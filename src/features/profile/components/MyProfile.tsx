"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Banner } from "~/components/ui/Banner";
import { Button, buttonClasses } from "~/components/ui/Button";
import { CREATE_CLUB_PATH, CREATE_EVENT_PATH } from "~/components/layout/nav";
import { Icon } from "~/components/ui/Icon";
import { calculateAge } from "~/lib/format/dates";
import { ClubCard } from "~/features/feed/components/ClubCard";
import { EventCard } from "~/features/feed/components/EventCard";
import { meBadgesQuery, meClubsQuery, meEventsQuery, meQuery, meStatsQuery } from "~/lib/query/users";
import { useSession } from "~/lib/session/SessionProvider";
import { userPath } from "~/lib/links/urls";
import { AboutCard } from "./AboutCard";
import { BadgeTaskCard } from "./BadgeTaskCard";
import { ProfileHeader } from "./ProfileHeader";
import { ProfileSkeleton } from "./ProfileSkeleton";
import { ProfileStrip } from "./ProfileStrip";

/**
 * Your profile (iOS `ProfileView`): the header, the About card, the badge task, then the Events and
 * Clubs strips.
 *
 * Each part reads on its own and draws as soon as its answer lands, which is how iOS fills the
 * screen (`ProfileViewModel.fetchAllData`). A part whose read fails is absent — iOS leaves it at
 * its initial value — except the profile itself, without which there is no page, and the two
 * strips, which say they couldn't load and offer a retry rather than showing their empty state.
 */
export function MyProfile() {
  const enabled = useSession().status === "signedIn";
  const me = useQuery({ ...meQuery(), enabled });
  const stats = useQuery({ ...meStatsQuery(), enabled });
  const badges = useQuery({ ...meBadgesQuery(), enabled });
  const events = useQuery({ ...meEventsQuery(), enabled });
  const clubs = useQuery({ ...meClubsQuery(), enabled });

  if (me.isError) {
    return (
      <Banner
        tone="error"
        title="We couldn't load your profile."
        action={
          <Button variant="secondary" size="sm" onClick={() => void me.refetch()}>
            Try again
          </Button>
        }
      >
        Check your connection and try again.
      </Banner>
    );
  }

  // null is "signed in but no profile yet": `AccountChecks` already has the About-you step open
  // over the page, so the skeleton is what belongs behind it.
  const user = me.data;
  if (!user) return <ProfileSkeleton />;

  const task = badges.data?.task ?? null;

  return (
    <>
      <ProfileHeader
        user={user}
        age={calculateAge(user.birthDate)}
        label="You"
        stats={stats.data ?? null}
        statsPending={stats.isPending}
        actions={
          <div className="grid grid-cols-2 gap-2.5">
            <Link href="/profile/edit" className={buttonClasses({ variant: "tinted", tone: "stone", fullWidth: true })}>
              <Icon name="pencil-square" className="h-4.5 w-4.5" strokeWidth={2} />
              Edit
            </Link>
            <Link href="/settings/wallet" className={buttonClasses({ variant: "tinted", tone: "stone", fullWidth: true })}>
              <Icon name="credit-card" className="h-4.5 w-4.5" strokeWidth={2} />
              Wallet
            </Link>
          </div>
        }
      />

      <AboutCard user={user} badges={badges.data?.badges ?? []} />

      {task && badges.data && (
        <BadgeTaskCard task={task} referralCode={user.details.referralCode} supply={badges.data.supply} />
      )}

      <ProfileStrip
        title="Events"
        count={events.data?.listCount ?? 0}
        viewAllHref={`${userPath(user.id)}/events`}
        loading={events.isPending}
        failed={events.isError}
        onRetry={() => void events.refetch()}
        empty={{
          icon: "calendar",
          title: "No events",
          actionLabel: "Create Event",
          actionHref: CREATE_EVENT_PATH,
        }}
        items={(events.data?.items ?? []).map((event) => ({
          key: event.id,
          card: <EventCard event={event} viewerId={user.id} />,
        }))}
      />

      <ProfileStrip
        title="Clubs"
        count={clubs.data?.listCount ?? 0}
        viewAllHref={`${userPath(user.id)}/clubs`}
        loading={clubs.isPending}
        failed={clubs.isError}
        onRetry={() => void clubs.refetch()}
        empty={{
          icon: "user-group",
          title: "No Clubs",
          actionLabel: "Create Club",
          actionHref: CREATE_CLUB_PATH,
        }}
        items={(clubs.data?.items ?? []).map((club) => ({
          key: club.id,
          card: <ClubCard club={club} />,
        }))}
      />
    </>
  );
}
