"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";
import { Toast } from "~/components/ui/Toast";
import { safeReturnTo } from "~/lib/links/returnTo";
import { useSession } from "~/lib/session/SessionProvider";
import type { SessionUser } from "~/lib/app-api/types/auth";

export type AuthStep = "login" | "register" | "verify" | "forgot";

/**
 * What one screen hands the next. **Never a URL parameter**: an email in an address bar survives in
 * history, in server logs and in referrers, and the password would be far worse (SPEC §9).
 */
export type AuthHandoff = {
  email: string;
  /** Known only when the person typed it in this flow; the verify step signs in with it. */
  password?: string;
  /** The Register screen's email-updates choice, carried to the verify call. */
  subToEmail?: boolean;
};

type AuthFlowValue = {
  handoff: AuthHandoff | null;
  /** A one-off message for the next screen to announce, shown as a `Toast`. */
  notice: string | null;
  clearNotice: () => void;
  /** Moves the flow on: a route change between the pages, a step change inside the dialog. */
  go: (step: AuthStep, next?: { handoff?: AuthHandoff | null; notice?: string | null }) => void;
  /** A sign-in route answered and its cookies are set: tell the session, then leave. */
  finish: (user: SessionUser) => void;
};

const AuthFlowContext = createContext<AuthFlowValue | null>(null);

export function useAuthFlow(): AuthFlowValue {
  const value = useContext(AuthFlowContext);
  if (!value) throw new Error("useAuthFlow needs an AuthFlowProvider");
  return value;
}

const PATHS: Record<AuthStep, string> = {
  login: "/login",
  register: "/register",
  verify: "/verify",
  forgot: "/forgot-password",
};

/** The shared half: what is carried between the steps, and how a notice is read once. */
function useCarried() {
  const [handoff, setHandoff] = useState<AuthHandoff | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const clearNotice = useCallback(() => setNotice(null), []);
  return { handoff, setHandoff, notice, setNotice, clearNotice };
}

/**
 * The flow behind the four `(auth)` pages. It lives in the group's **layout**, so moving from
 * `/register` to `/verify` keeps the email and password in memory while the URL stays clean: a
 * layout is not remounted by a client-side navigation between its own pages.
 *
 * Opened cold — a reload, a bookmark, a link — there is no handoff, and `/verify` shows its
 * designed empty state instead of a form that cannot work (SPEC §6.3).
 */
export function AuthPagesFlow({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { signedIn } = useSession();
  const params = useSearchParams();
  const carried = useCarried();
  const returnTo = safeReturnTo(params.get("returnTo"));

  const { setHandoff, setNotice } = carried;
  const go = useCallback<AuthFlowValue["go"]>(
    (next, options) => {
      if (options && "handoff" in options) setHandoff(options.handoff ?? null);
      if (options && "notice" in options) setNotice(options.notice ?? null);
      // `returnTo` follows the person between login and register; the other two never carry it.
      const query = returnTo !== "/" && (next === "login" || next === "register")
        ? `?returnTo=${encodeURIComponent(returnTo)}`
        : "";
      router.push(`${PATHS[next]}${query}`);
    },
    [router, returnTo, setHandoff, setNotice],
  );

  const finish = useCallback<AuthFlowValue["finish"]>(
    (user) => {
      signedIn(user);
      // replace, not push: Back must not land on a sign-in page the person has already passed.
      router.replace(returnTo);
    },
    [signedIn, router, returnTo],
  );

  const value = useMemo<AuthFlowValue>(
    () => ({ handoff: carried.handoff, notice: carried.notice, clearNotice: carried.clearNotice, go, finish }),
    [carried.handoff, carried.notice, carried.clearNotice, go, finish],
  );
  return (
    <AuthFlowContext.Provider value={value}>
      {children}
      {carried.notice && <Toast message={carried.notice} onDone={carried.clearNotice} />}
    </AuthFlowContext.Provider>
  );
}

/**
 * The same flow inside `AuthDialog`: the steps swap in place, so the page underneath — the event
 * someone was about to join — is never navigated away from, and the pending action can resume.
 */
export function AuthDialogFlow({
  initialStep = "login",
  onDone,
  children,
}: {
  initialStep?: AuthStep;
  /** Signed in: the dialog closes and whatever was pending runs. */
  onDone: (user: SessionUser) => void;
  children: (step: AuthStep) => ReactNode;
}) {
  const { signedIn } = useSession();
  const [step, setStep] = useState<AuthStep>(initialStep);
  const carried = useCarried();

  const { setHandoff, setNotice } = carried;
  const go = useCallback<AuthFlowValue["go"]>(
    (next, options) => {
      if (options && "handoff" in options) setHandoff(options.handoff ?? null);
      if (options && "notice" in options) setNotice(options.notice ?? null);
      setStep(next);
    },
    [setHandoff, setNotice],
  );

  const finish = useCallback<AuthFlowValue["finish"]>(
    (user) => {
      signedIn(user);
      onDone(user);
    },
    [signedIn, onDone],
  );

  const value = useMemo<AuthFlowValue>(
    () => ({ handoff: carried.handoff, notice: carried.notice, clearNotice: carried.clearNotice, go, finish }),
    [carried.handoff, carried.notice, carried.clearNotice, go, finish],
  );
  return (
    <AuthFlowContext.Provider value={value}>
      {children(step)}
      {carried.notice && <Toast message={carried.notice} onDone={carried.clearNotice} />}
    </AuthFlowContext.Provider>
  );
}
