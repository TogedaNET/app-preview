"use client";

import { useRouter } from "next/navigation";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { authApi } from "~/lib/app-api/auth";
import { clearStored } from "~/lib/storage/local";
import { SESSION_ENDED_EVENT } from "~/lib/app-api/core";
import type { SessionUser } from "~/lib/app-api/types/auth";

/**
 * Keys the pre-0.2 site kept in localStorage: the access token and its helpers, all retired. They
 * are deleted on load and on sign-out. The old session isn't carried over: people sign in once more.
 */
const RETIRED_KEYS = [
  "togeda_token",
  "togeda_display_name",
  "togeda_pending_email",
  "togeda_pending_password",
  "togeda_joined_events",
  "togeda_return_to",
  "togeda_google_auth_complete",
];

function removeRetiredKeys() {
  try {
    for (const key of RETIRED_KEYS) localStorage.removeItem(key);
  } catch {
    // storage unavailable
  }
}

/**
 * Everything this browser remembered for the person who was signed in — the feeds’ city and its
 * recents (ticket 2.2) and the search recents (ticket 2.6) — goes when their session does, whether
 * they signed out or a route answered 401. It is cleared here rather than in `signOut` because a
 * 401 and a block end a session too, and whoever signs in next may not be the same person. Nothing
 * here is needed by them, and some of it says where the last person was looking.
 */
function forgetThisPerson() {
  removeRetiredKeys();
  clearStored();
}

type SessionValue = {
  status: "signedIn" | "signedOut";
  user: SessionUser | null;
  /** A new value on every sign-in and sign-out: per-user fetches key on it. Null when signed out. */
  key: string | null;
  /** A sign-in route answered (its cookies are set): this person is signed in now. */
  signedIn: (user: SessionUser) => void;
  /** Signed out at once; the route then revokes the refresh token and deletes the cookies. */
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionValue | null>(null);

/**
 * Who is signed in, for client components. The tokens are in httpOnly cookies the browser never
 * reads; this holds only who.
 *
 * Seeded once from the server (the root layout reads the cookie), then changed only here: by
 * `signedIn`, `signOut`, or a 401 from any route (`SESSION_ENDED_EVENT`). It doesn't follow later
 * server renders. During the sign-in modal's About-you step the cookie already exists, but the
 * person counts as signed in only once the profile is saved.
 */
export function SessionProvider({ initialUser, children }: { initialUser: SessionUser | null; children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<{ user: SessionUser | null; version: number }>({ user: initialUser, version: 0 });
  const signedInRef = useRef(initialUser !== null);
  signedInRef.current = state.user !== null;

  const signedIn = useCallback(
    (user: SessionUser) => {
      setState((s) => ({ user, version: s.version + 1 }));
      router.refresh();
    },
    [router],
  );

  const endLocally = useCallback(() => {
    if (signedInRef.current) forgetThisPerson();
    setState((s) => (s.user ? { user: null, version: s.version + 1 } : s));
  }, []);

  const signOut = useCallback(async () => {
    endLocally();
    forgetThisPerson();
    try {
      await authApi.logout();
    } catch {
      // Offline: the cookies outlive this page; the next load is signed in again.
    }
    router.refresh();
  }, [endLocally, router]);

  useEffect(removeRetiredKeys, []);

  useEffect(() => {
    const onEnded = () => {
      if (!signedInRef.current) return;
      endLocally();
      router.refresh();
    };
    window.addEventListener(SESSION_ENDED_EVENT, onEnded);
    return () => window.removeEventListener(SESSION_ENDED_EVENT, onEnded);
  }, [endLocally, router]);

  const value = useMemo<SessionValue>(
    () => ({
      status: state.user ? "signedIn" : "signedOut",
      user: state.user,
      key: state.user ? `${state.user.id}:${state.version}` : null,
      signedIn,
      signOut,
    }),
    [state, signedIn, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
