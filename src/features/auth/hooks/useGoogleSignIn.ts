"use client";

import { useGoogleLogin } from "@react-oauth/google";
import { useState } from "react";
import { authApi } from "~/lib/app-api/auth";
import type { SessionUser } from "~/lib/app-api/types/auth";

/**
 * "Continue with Google", shared by the login page, the register page and `AuthDialog`.
 *
 * The authorization code goes to `/api/auth/google`, which exchanges it on the server and sets the
 * session cookies — the browser never holds a token. Unlike password sign-in this one does go
 * through the Togeda backend, so a banned account is refused here and now (SPEC §1).
 */
export function useGoogleSignIn(onSignedIn: (user: SessionUser) => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const start = useGoogleLogin({
    flow: "auth-code",
    onSuccess: (response) => {
      void (async () => {
        setBusy(true);
        setError("");
        const res = await authApi.googleSignIn(response.code);
        if (!res.ok) {
          setError(res.data.error ?? "Google sign-in failed.");
          setBusy(false);
          return;
        }
        onSignedIn(res.data.user);
        setBusy(false);
      })();
    },
    onError: () => {
      setBusy(false);
      setError("Google sign-in failed. Please try again.");
    },
  });

  return { start, busy, error };
}
