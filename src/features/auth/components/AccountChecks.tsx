"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { meQuery } from "~/lib/query/users";
import { useSession } from "~/lib/session/SessionProvider";
import { isDeletedAccount, needsProfile } from "../logic/account";
import AuthModal from "./AuthModal";

/**
 * The checks every page runs for a signed-in person (they used to live in UserBadge): a deleted
 * account is signed out, and someone without a profile gets the required About-you step, once per
 * sign-in. Mounted once, in the root layout.
 */
export function AccountChecks() {
  const { status, key, signOut } = useSession();
  const me = useQuery({ ...meQuery(), enabled: status === "signedIn" });
  // The sign-in (session key) the About-you step was opened for.
  const [askedFor, setAskedFor] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const deleted = me.data ? isDeletedAccount(me.data) : false;
  useEffect(() => {
    if (deleted) void signOut();
  }, [deleted, signOut]);

  const owed = status === "signedIn" && me.isSuccess && needsProfile(me.data);
  useEffect(() => {
    if (!owed || !key || askedFor === key) return;
    setAskedFor(key);
    setOpen(true);
  }, [owed, key, askedFor]);

  if (!open) return null;
  return <AuthModal initialScreen="registerDetails" required onClose={() => setOpen(false)} />;
}
