"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ICON_BUTTON } from "~/components/layout/BackButton";
import { Icon } from "~/components/ui/Icon";
import { Menu, type MenuItem } from "~/components/ui/Menu";
import { ShareSheet } from "~/features/sharing/components/ShareSheet";
import { meQuery } from "~/lib/query/users";
import { shareUrl } from "~/lib/links/urls";
import { useSession } from "~/lib/session/SessionProvider";

/**
 * The gear at the end of the profile's top bar (iOS's gear `Menu`, `ProfileView.swift:297-345`):
 * Settings and Share ("Share via" on iOS, its system share sheet). "Insta Story" is app-only and left out.
 *
 * Share needs the person's own id, so it waits — disabled, keeping its place in the list — until
 * the profile has loaded.
 */
export function ProfileMenu() {
  const enabled = useSession().status === "signedIn";
  const me = useQuery({ ...meQuery(), enabled });
  const [sharing, setSharing] = useState(false);

  const items: readonly MenuItem[] = [
    { label: "Settings", icon: "cog-6-tooth", href: "/settings" },
    { label: "Share", icon: "share", onSelect: () => setSharing(true), disabled: !me.data },
  ];

  return (
    <>
      <Menu
        items={items}
        align="end"
        trigger={(props) => (
          <button {...props} aria-label="Profile menu" className={ICON_BUTTON}>
            <Icon name="cog-6-tooth" className="h-6 w-6" />
          </button>
        )}
      />
      {sharing && me.data && (
        <ShareSheet title="Share profile" url={shareUrl("user", me.data.id)} onClose={() => setSharing(false)} />
      )}
    </>
  );
}
