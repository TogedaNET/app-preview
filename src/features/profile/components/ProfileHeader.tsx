import type { ReactNode } from "react";
import ImageGallery from "~/components/entity/ImageGallery";
import { Icon, type IconName } from "~/components/ui/Icon";
import type { UserInfo } from "~/lib/api/types";
import type { MeStatsResponse } from "~/lib/app-api/types/users";
import { ProfileStats } from "./ProfileStats";
import { RoleSeal, sealRole } from "~/components/ui/RoleSeal";

function Meta({ icon, children }: { icon: IconName; children: string }) {
  return (
    <span className="flex items-center gap-1.5 text-sm font-semibold text-fg-muted">
      <Icon name={icon} className="h-4 w-4 shrink-0" />
      {children}
    </span>
  );
}

/**
 * Everything this header reads. Both a whole `UserInfo` (your own profile) and a `PublicUser`
 * (somebody else's, ticket 1.9) satisfy it — which is why `location` is only its name and the age
 * arrives already worked out: the narrower of the two sources has no more than this.
 */
export type ProfileHeaderSource = Pick<
  UserInfo,
  "id" | "firstName" | "lastName" | "userRole" | "occupation" | "profilePhotos" | "friendsCount" | "participatedPostsCount"
> & { location: { name: string } };

/**
 * The top of the profile (`ProfileView.swift:33-151`, `UserProfileView.swift:104-375`): the photos,
 * the name with its seal, occupation and age, the city, the stats row, then whatever buttons belong
 * to whoever is looking.
 *
 * The age chip is absent when there is no age to show, and the city is `location.name` — iOS has
 * the composed "city, country" version commented out (`ProfileView.swift:83-86`).
 */
export function ProfileHeader({
  user,
  age,
  label,
  stats,
  statsPending,
  actions,
  tag,
  mutuals = null,
  lockedEvents = null,
}: {
  user: ProfileHeaderSource;
  /** Already worked out: your own profile has a birth date to read, someone else's never leaves the server. */
  age: number | null;
  /** What a screen reader calls this section: "You", or the person's name. */
  label: string;
  stats: MeStatsResponse | null;
  statsPending: boolean;
  /** Edit and Wallet on your own, the friendship buttons on somebody else's. */
  actions: ReactNode;
  /** The "Blocked from Togeda" capsule, when it applies. */
  tag?: ReactNode;
  mutuals?: number | null;
  lockedEvents?: string | null;
}) {
  const name = `${user.firstName} ${user.lastName}`.trim();
  const role = sealRole(user.userRole);

  return (
    <section aria-label={label}>
      <ImageGallery images={user.profilePhotos} alt={`${name}, photo`} aspect="profile" />

      <div className="mt-4 flex flex-col items-center gap-2 text-center">
        <div className="flex items-center justify-center gap-1.5">
          <h1 className="line-clamp-2 text-2xl font-bold tracking-tight text-fg">{name}</h1>
          {role && <RoleSeal role={role} />}
        </div>
        {tag}
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          {user.occupation !== "" && <Meta icon="briefcase">{user.occupation}</Meta>}
          {age !== null && <Meta icon="cake">{`${age}y`}</Meta>}
        </div>
        <Meta icon="map-pin">{user.location.name}</Meta>
      </div>

      <ProfileStats
        userId={user.id}
        friendsCount={user.friendsCount}
        eventsCount={user.participatedPostsCount}
        stats={stats}
        statsPending={statsPending}
        mutuals={mutuals}
        lockedEvents={lockedEvents}
      />

      <div className="mt-4">{actions}</div>
    </section>
  );
}
