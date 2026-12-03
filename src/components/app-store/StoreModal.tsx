"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BrandIcon } from "~/components/ui/BrandIcon";
import { Icon } from "~/components/ui/Icon";

// The "get the app" and "contact the organizer" dialogs, and opening a page in the installed app.

const APP_STORE_URL = "https://apps.apple.com/bg/app/togeda-friends-activities/id6737203832";
const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=net.togeda.app";
const DEEP_LINK_SCHEME = "togedaapp";
const ANDROID_PACKAGE = "net.togeda.app";
const ANDROID_API_HOST = "api.togeda.net";

export type Platform = "ios" | "android" | "desktop" | "unknown";

export function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "unknown";
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

export function PlusIcon() {
  return (
    <Icon name="plus" className="h-5 w-5 shrink-0" strokeWidth={2.5} />
  );
}

// ── Store modal ────────────────────────────────────────────────────────────

export function StoreModal({ type, onClose, variant = "join" }: { type: "event" | "club"; onClose: () => void; variant?: "join" | "explore" | "contact" }) {
  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  const noun = type === "event" ? "this event" : "this club";
  const title = variant === "explore" ? "See more on Togeda" : variant === "contact" ? "Contact Organizer" : "Open in Togeda";
  const subtitle = variant === "explore"
    ? "Download the free app for more information and full access to all features."
    : variant === "contact"
    ? "Message the organizer directly in the Togeda app to request a refund."
    : `Download the free app to join ${noun}`;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-end justify-center sm:items-center"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-scrim/70 backdrop-blur-sm" />

      {/* Sheet */}
      <div
        className="relative z-10 w-full max-w-sm rounded-t-3xl sm:rounded-3xl bg-surface border border-hairline p-6 pb-10 sm:pb-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle (mobile) */}
        <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-fg/20 sm:hidden" />

        {/* Close */}
        <button
          onClick={onClose}
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-fill-strong text-fg hover:bg-fill-strong-hover transition-colors"
        >
          <Icon name="x-mark" className="h-4 w-4" strokeWidth={2} />
        </button>

        {/* Togeda wordmark / icon */}
        <div className="mb-5 flex flex-col items-center gap-3 text-center">
          <img src="/togeda-logo.png" alt="Togeda" className="h-16 w-16 rounded-2xl" />
          <div>
            <p className="text-lg font-bold text-fg">{title}</p>
            <p className="mt-1 text-sm text-fg-muted">
              {subtitle}
            </p>
          </div>
        </div>

        {/* Store buttons */}
        <div className="flex flex-col gap-3">
          <a
            href={APP_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-2xl bg-primary px-5 py-3.5 transition-all hover:bg-primary-hover active:scale-[0.98]"
          >
            <BrandIcon name="apple" className="h-7 w-7 shrink-0 fill-on-primary" />
            <div className="flex-1">
              <p className="text-[11px] font-medium text-fg-faint">Download on the</p>
              <p className="text-base font-bold text-on-primary leading-tight">App Store</p>
            </div>
            <Icon name="chevron-right" className="h-4 w-4 text-fg-muted" strokeWidth={2} />
          </a>

          <a
            href={PLAY_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-2xl bg-primary px-5 py-3.5 transition-all hover:bg-primary-hover active:scale-[0.98]"
          >
            <BrandIcon name="google-play" className="h-7 w-7 shrink-0" />
            <div className="flex-1">
              <p className="text-[11px] font-medium text-fg-faint">Get it on</p>
              <p className="text-base font-bold text-on-primary leading-tight">Google Play</p>
            </div>
            <Icon name="chevron-right" className="h-4 w-4 text-fg-muted" strokeWidth={2} />
          </a>
        </div>
      </div>
    </div>,
    document.body
  );
}

// ── Contact Organizer modal ────────────────────────────────────────────────

export function ContactOrganizerModal({
  type,
  ownerName,
  ownerEmail,
  onOpenApp,
  onClose,
}: {
  type: "event" | "club";
  ownerName?: string;
  ownerEmail?: string;
  onOpenApp: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  const noun = type === "event" ? "event organizer" : "club organizer";

  return createPortal(
    <div className="fixed inset-0 z-9999 flex items-end justify-center sm:items-center" onClick={onClose}>
      <div className="absolute inset-0 bg-scrim/70 backdrop-blur-sm" />
      <div
        className="relative z-10 w-full max-w-sm rounded-t-3xl sm:rounded-3xl bg-surface border border-hairline p-6 pb-10 sm:pb-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-fg/20 sm:hidden" />
        <button
          onClick={onClose}
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-fill-strong text-fg hover:bg-fill-strong-hover transition-colors"
        >
          <Icon name="x-mark" className="h-4 w-4" strokeWidth={2} />
        </button>

        <div className="mb-6">
          <p className="text-lg font-bold text-fg">Contact Organizer</p>
          {ownerName && (
            <p className="mt-1 text-sm text-fg-muted">
              Get in touch with <span className="font-medium text-fg-soft">{ownerName}</span>
            </p>
          )}
          {!ownerName && (
            <p className="mt-1 text-sm text-fg-muted">Reach out to the {noun} directly.</p>
          )}
        </div>

        <div className="flex flex-col gap-3">
          {/* Via app */}
          <button
            onClick={() => { onClose(); onOpenApp(); }}
            className="flex items-center gap-4 rounded-2xl bg-fill border border-hairline px-5 py-4 text-left transition-all hover:bg-fill-hover active:scale-[0.98]"
          >
            <img src="/togeda-logo.png" alt="Togeda" className="h-10 w-10 rounded-xl shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-fg">Message in Togeda</p>
              <p className="text-xs text-fg-muted mt-0.5">Open the app to send a direct message</p>
            </div>
            <Icon name="chevron-right" className="h-4 w-4 text-fg-faint shrink-0" strokeWidth={2} />
          </button>

          {/* Via email */}
          {ownerEmail ? (
            <a
              href={`mailto:${ownerEmail}`}
              onClick={onClose}
              className="flex items-center gap-4 rounded-2xl bg-fill border border-hairline px-5 py-4 text-left transition-all hover:bg-fill-hover active:scale-[0.98]"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-fill-strong">
                <Icon name="envelope" className="h-5 w-5 text-fg-soft" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-fg">Send an Email</p>
                <p className="truncate text-xs text-fg-muted mt-0.5">{ownerEmail}</p>
              </div>
              <Icon name="chevron-right" className="h-4 w-4 text-fg-faint shrink-0" strokeWidth={2} />
            </a>
          ) : (
            <div className="flex items-center gap-4 rounded-2xl bg-glass border border-fg/8 px-5 py-4 opacity-40">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-fill-strong">
                <Icon name="envelope" className="h-5 w-5 text-fg-muted" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-fg">Send an Email</p>
                <p className="text-xs text-fg-faint mt-0.5">Email not available</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

/** The app link for an event or club: an Android intent, else the togedaapp:// scheme. */
export function buildDeepLink(type: "event" | "club", id: string, platform: Platform): string {
  const encoded = encodeURIComponent(id);
  if (platform === "android") {
    return `intent://${ANDROID_API_HOST}/in-app/${type}?id=${encoded}#Intent;scheme=https;package=${ANDROID_PACKAGE};end`;
  }
  return `${DEEP_LINK_SCHEME}://${type}?id=${encoded}`;
}

/**
 * Opens the page in the installed app on phones; shows the store dialog when the app doesn't
 * open within 1.8 s, and straight away on desktop. Returns the store dialog to render.
 */
export function useOpenInApp(type: "event" | "club", id: string) {
  const [showStore, setShowStore] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  function openInApp() {
    const platform = detectPlatform();
    if (platform !== "ios" && platform !== "android") {
      setShowStore(true);
      return;
    }
    window.location.href = buildDeepLink(type, id, platform);
    const onHide = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      document.removeEventListener("visibilitychange", onHide);
    };
    document.addEventListener("visibilitychange", onHide);
    timerRef.current = setTimeout(() => {
      document.removeEventListener("visibilitychange", onHide);
      setShowStore(true);
    }, 1800);
  }

  return { openInApp, showStore, closeStore: () => setShowStore(false) };
}
