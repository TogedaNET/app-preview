"use client";

import { useQuery } from "@tanstack/react-query";
import { meQuery } from "~/lib/query/users";
import { useSession } from "~/lib/session/SessionProvider";

/** The signed-in person's name and photo for the Profile item; empty while they load. */
export function useMe() {
  const { status } = useSession();
  const me = useQuery({ ...meQuery(), enabled: status === "signedIn" });
  const name = me.data ? `${me.data.firstName} ${me.data.lastName}`.trim() : "";
  return { name, photo: me.data?.profilePhotos[0] ?? null };
}
