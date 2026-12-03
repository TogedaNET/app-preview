"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useSession } from "~/lib/session/SessionProvider";
import AuthModal from "./AuthModal";
import { StoreModal } from "~/components/app-store/StoreModal";
import type { UserInfo } from "~/lib/api/types";
import { authApi } from "~/lib/app-api/auth";
import { Icon } from "~/components/ui/Icon";

const DEEP_LINK_SCHEME = "togedaapp";
const ANDROID_PACKAGE = "net.togeda.app";
const ANDROID_API_HOST = "api.togeda.net";

export default function UserBadge() {
  const { user, key: sessionKey, signOut } = useSession();
  const [open, setOpen] = useState(false);
  const [info, setInfo] = useState<UserInfo | null>(null);
  const [showAuth, setShowAuth] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showStoreModal, setShowStoreModal] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const hasAutoOpenedModal = useRef(false);
  const storeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Derive deep link target from URL when on an event/club page
  const pageType = pathname === "/event" ? "event" as const
    : pathname === "/club" ? "club" as const
    : null;
  const pageId = searchParams.get("id");

  function handleOpenInApp() {
    const ua = navigator.userAgent;
    const isIOS = /iPhone|iPad|iPod/i.test(ua);
    const isAndroid = /Android/i.test(ua);

    // If we're on an event/club page, try to deep link into the app first
    if (pageType && pageId && (isIOS || isAndroid)) {
      let deepLink: string;
      if (isAndroid) {
        deepLink = `intent://${ANDROID_API_HOST}/in-app/${pageType}?id=${pageId}#Intent;scheme=https;package=${ANDROID_PACKAGE};end`;
      } else {
        deepLink = `${DEEP_LINK_SCHEME}://${pageType}?id=${pageId}`;
      }
      window.location.href = deepLink;

      const onHide = () => {
        if (storeTimerRef.current) clearTimeout(storeTimerRef.current);
        document.removeEventListener("visibilitychange", onHide);
      };
      document.addEventListener("visibilitychange", onHide);
      storeTimerRef.current = setTimeout(() => {
        document.removeEventListener("visibilitychange", onHide);
        setShowStoreModal(true);
      }, 1800);
      return;
    }

    // Desktop or no specific page context → show store modal directly
    setShowStoreModal(true);
  }

  const fetchInfo = useCallback(() => {
    if (!sessionKey) return;
    void authApi.getMe()
      .then((r) => {
        if (r.ok) setInfo(r.data);
      })
      .catch(() => undefined);
  }, [sessionKey]);

  // Fetch info + conditionally open profile modal when someone signs in
  useEffect(() => {
    if (!sessionKey) {
      // Reset on logout
      hasAutoOpenedModal.current = false;
      setInfo(null);
      return;
    }
    void authApi.getMe()
      .then((r) => {
        if (r.ok) {
          const d = r.data;
          const isDeleted = d.email === "deletedEmail" && d.firstName === "Deleted" && d.lastName === "user";
          if (isDeleted) { void signOut(); return; }
          setInfo(d);
          if (!d.firstName && !hasAutoOpenedModal.current) {
            hasAutoOpenedModal.current = true;
            setShowProfileModal(true);
          }
        } else if (r.status === 404 && !hasAutoOpenedModal.current) {
          hasAutoOpenedModal.current = true;
          setShowProfileModal(true);
        }
      })
      .catch(() => undefined);
  }, [sessionKey, signOut]);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  // Not logged in — show a compact Log in button. The server knows the session, so this renders
  // the right badge from the first paint.
  if (!user) {
    return (
      <>
        <div className="fixed right-4 top-4 z-9998 flex items-center gap-2">
          <button
            onClick={handleOpenInApp}
            className="rounded-full bg-fill-strong border border-fg/20 px-4 py-2 text-sm font-semibold text-fg shadow-lg backdrop-blur-sm transition-all hover:bg-fill-strong-hover active:scale-95"
          >
            Open in App
          </button>
          <button
            onClick={() => setShowAuth(true)}
            className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-on-primary shadow-lg transition-all hover:bg-primary-hover active:scale-95"
          >
            Log in
          </button>
        </div>
        {showAuth && <AuthModal onClose={() => setShowAuth(false)} onProfileCreated={fetchInfo} />}
        {showStoreModal && <StoreModal type={pageType ?? "event"} onClose={() => setShowStoreModal(false)} variant="explore" />}
      </>
    );
  }

  // Until the profile loads, the Cognito username stands in (what the badge showed before 0.2).
  const fullName = info ? `${info.firstName} ${info.lastName}` : user.id;
  const email = info?.email ?? user.id;
  const photo = info?.profilePhotos?.[0];
  const initial = (info?.firstName ?? user.id).charAt(0).toUpperCase();

  return (
    <div ref={ref} className="fixed right-4 top-4 z-9998 flex items-center gap-2">
      {/* Open in App button */}
      <button
        onClick={handleOpenInApp}
        className="rounded-full bg-fill-strong border border-fg/20 px-4 py-2 text-sm font-semibold text-fg shadow-lg backdrop-blur-sm transition-all hover:bg-fill-strong-hover active:scale-95"
      >
        Open in App
      </button>
      {/* Avatar button */}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="Account"
        className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full ring-2 ring-fg/20 shadow-lg transition-transform hover:scale-105 active:scale-95"
      >
        {photo ? (
          <img src={photo} alt={fullName} className="h-10 w-10 object-cover rounded-full" />
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-primary text-sm font-bold text-on-primary">
            {initial}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      {open && (
        <div className="absolute right-0 top-12 w-72 rounded-2xl border border-hairline bg-surface shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="flex items-center gap-3 p-4 border-b border-hairline">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full ring-2 ring-hairline">
              {photo ? (
                <img src={photo} alt={fullName} className="h-10 w-10 object-cover rounded-full" />
              ) : (
                <span className="flex h-full w-full items-center justify-center bg-primary text-sm font-bold text-on-primary">
                  {initial}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-fg">{fullName}</p>
              <p className="truncate text-xs text-fg-muted">{email}</p>
              {info?.occupation && (
                <p className="truncate text-xs text-fg-faint mt-0.5">{info.occupation}</p>
              )}
            </div>
          </div>

          {/* Stats */}
          {info && (
            <div className="grid grid-cols-2 divide-x divide-hairline border-b border-hairline">
              <div className="flex flex-col items-center py-3">
                <span className="text-base font-bold text-fg">{info.friendsCount}</span>
                <span className="text-[11px] text-fg-faint">Friends</span>
              </div>
              <div className="flex flex-col items-center py-3">
                <span className="text-base font-bold text-fg">{info.participatedPostsCount}</span>
                <span className="text-[11px] text-fg-faint">Events joined</span>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="p-2">
            <button
              onClick={() => { void signOut(); setOpen(false); }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-fg-muted transition-colors hover:bg-fill hover:text-fg"
            >
              <Icon name="leave" className="h-4 w-4 shrink-0" />
              Log out
            </button>
          </div>
        </div>
      )}
      {showProfileModal && (
        <AuthModal
          initialScreen="registerDetails"
          required
          onClose={() => setShowProfileModal(false)}
          onProfileCreated={fetchInfo}
        />
      )}
      {showStoreModal && <StoreModal type={pageType ?? "event"} onClose={() => setShowStoreModal(false)} variant="explore" />}
    </div>
  );
}
