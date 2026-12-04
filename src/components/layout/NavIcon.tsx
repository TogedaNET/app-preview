"use client";

import { Avatar } from "~/components/ui/Avatar";
import { Icon } from "~/components/ui/Icon";
import type { Destination } from "./nav";
import { NavBadge } from "./NavBadge";
import { useMe } from "./useMe";

/** A destination's icon with its badge: bolder when active; the Profile item draws the avatar. */
export function NavIcon({ destination, active, count }: { destination: Destination; active: boolean; count: number }) {
  return (
    <span className="relative flex h-7 w-7 shrink-0 items-center justify-center">
      {destination.icon === "avatar" ? (
        <ProfileAvatar active={active} />
      ) : (
        <Icon name={destination.icon} className="h-6.5 w-6.5" strokeWidth={active ? 2 : 1.5} />
      )}
      <NavBadge count={count} cap={destination.badge === "notifications" ? 99 : undefined} />
    </span>
  );
}

function ProfileAvatar({ active }: { active: boolean }) {
  const { name, photo } = useMe();
  return <Avatar src={photo} name={name} size={28} decorative className={active ? "outline-2 outline-offset-2 outline-fg" : ""} />;
}

/** The Create item's icon: a plus in a rounded square (iOS `plus.square`). */
export function CreateIcon() {
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center">
      <span className="flex h-6 w-6 items-center justify-center rounded-[7px] border-[1.5px] border-current">
        <Icon name="plus" className="h-4 w-4" strokeWidth={2} />
      </span>
    </span>
  );
}
