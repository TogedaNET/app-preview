import Link from "next/link";
import ImageGallery from "~/components/entity/ImageGallery";
import { buttonClasses } from "~/components/ui/Button";
import { Icon, type IconName } from "~/components/ui/Icon";
import type { UserInfo } from "~/lib/api/types";
import type { MeStatsResponse } from "~/lib/app-api/types/users";
import { calculateAge } from "~/lib/format/dates";
import { ProfileStats } from "./ProfileStats";
import { RoleSeal, sealRole } from "./RoleSeal";

function Meta({ icon, children }: { icon: IconName; children: string }) {
  return (
    <span className="flex items-center gap-1.5 text-sm font-semibold text-fg-muted">
      <Icon name={icon} className="h-4 w-4 shrink-0" />
      {children}
    </span>
  );
}

/**
 * The top of the profile (`ProfileView.swift:33-151`): the photos, the name with its seal,
 * occupation and age, the city, the stats row, then Edit and Wallet.
 *
 * The age chip is absent when the birth date can't be read, and the city is `location.name` — iOS
 * has the composed "city, country" version commented out (`ProfileView.swift:83-86`).
 */
export function ProfileHeader({
  user,
  stats,
  statsPending,
}: {
  user: UserInfo;
  stats: MeStatsResponse | null;
  statsPending: boolean;
}) {
  const name = `${user.firstName} ${user.lastName}`.trim();
  const role = sealRole(user.userRole);
  const age = calculateAge(user.birthDate);

  return (
    <section aria-label="You">
      <ImageGallery images={user.profilePhotos} alt={`${name}, photo`} aspect="profile" />

      <div className="mt-4 flex flex-col items-center gap-2 text-center">
        <div className="flex items-center justify-center gap-1.5">
          <h1 className="line-clamp-2 text-2xl font-bold tracking-tight text-fg">{name}</h1>
          {role && <RoleSeal role={role} />}
        </div>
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
      />

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <Link href="/profile/edit" className={buttonClasses({ variant: "tinted", tone: "stone", fullWidth: true })}>
          <Icon name="pencil-square" className="h-4.5 w-4.5" strokeWidth={2} />
          Edit
        </Link>
        <Link href="/settings/wallet" className={buttonClasses({ variant: "tinted", tone: "stone", fullWidth: true })}>
          <Icon name="credit-card" className="h-4.5 w-4.5" strokeWidth={2} />
          Wallet
        </Link>
      </div>
    </section>
  );
}
