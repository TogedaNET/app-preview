"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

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
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="h-5 w-5 shrink-0">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
    </svg>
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
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      {/* Sheet */}
      <div
        className="relative z-10 w-full max-w-sm rounded-t-3xl sm:rounded-3xl bg-stone-900 border border-white/10 p-6 pb-10 sm:pb-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle (mobile) */}
        <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-white/20 sm:hidden" />

        {/* Close */}
        <button
          onClick={onClose}
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
          </svg>
        </button>

        {/* Togeda wordmark / icon */}
        <div className="mb-5 flex flex-col items-center gap-3 text-center">
          <img src="/togeda-logo.png" alt="Togeda" className="h-16 w-16 rounded-2xl" />
          <div>
            <p className="text-lg font-bold text-white">{title}</p>
            <p className="mt-1 text-sm text-stone-400">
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
            className="flex items-center gap-3 rounded-2xl bg-white px-5 py-3.5 transition-all hover:bg-stone-100 active:scale-[0.98]"
          >
            <svg viewBox="0 0 24 24" className="h-7 w-7 shrink-0 fill-stone-900">
              <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
            </svg>
            <div className="flex-1">
              <p className="text-[11px] font-medium text-stone-500">Download on the</p>
              <p className="text-base font-bold text-stone-900 leading-tight">App Store</p>
            </div>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4 text-stone-400">
              <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
            </svg>
          </a>

          <a
            href={PLAY_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-2xl bg-white px-5 py-3.5 transition-all hover:bg-stone-100 active:scale-[0.98]"
          >
            <svg viewBox="0 0 24 24" className="h-7 w-7 shrink-0" fill="none">
              <path d="M3 20.5v-17c0-.83 1-.9 1.4-.4l14 8.5c.4.25.4.85 0 1.1l-14 8.5c-.4.4-1.4.33-1.4-.7z" fill="#4CAF50" />
              <path d="M3 3.5l9.5 9.5L3 22" fill="#F44336" />
              <path d="M17 12L3 3.5" fill="#FFEB3B" opacity=".9" />
              <path d="M17 12L3 20.5" fill="#2196F3" opacity=".9" />
            </svg>
            <div className="flex-1">
              <p className="text-[11px] font-medium text-stone-500">Get it on</p>
              <p className="text-base font-bold text-stone-900 leading-tight">Google Play</p>
            </div>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4 text-stone-400">
              <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
            </svg>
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
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div
        className="relative z-10 w-full max-w-sm rounded-t-3xl sm:rounded-3xl bg-stone-900 border border-white/10 p-6 pb-10 sm:pb-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-white/20 sm:hidden" />
        <button
          onClick={onClose}
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="mb-6">
          <p className="text-lg font-bold text-white">Contact Organizer</p>
          {ownerName && (
            <p className="mt-1 text-sm text-stone-400">
              Get in touch with <span className="font-medium text-stone-300">{ownerName}</span>
            </p>
          )}
          {!ownerName && (
            <p className="mt-1 text-sm text-stone-400">Reach out to the {noun} directly.</p>
          )}
        </div>

        <div className="flex flex-col gap-3">
          {/* Via app */}
          <button
            onClick={() => { onClose(); onOpenApp(); }}
            className="flex items-center gap-4 rounded-2xl bg-white/8 border border-white/10 px-5 py-4 text-left transition-all hover:bg-white/12 active:scale-[0.98]"
          >
            <img src="/togeda-logo.png" alt="Togeda" className="h-10 w-10 rounded-xl shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white">Message in Togeda</p>
              <p className="text-xs text-stone-400 mt-0.5">Open the app to send a direct message</p>
            </div>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4 text-stone-500 shrink-0">
              <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
            </svg>
          </button>

          {/* Via email */}
          {ownerEmail ? (
            <a
              href={`mailto:${ownerEmail}`}
              onClick={onClose}
              className="flex items-center gap-4 rounded-2xl bg-white/8 border border-white/10 px-5 py-4 text-left transition-all hover:bg-white/12 active:scale-[0.98]"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-5 w-5 text-stone-300">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white">Send an Email</p>
                <p className="truncate text-xs text-stone-400 mt-0.5">{ownerEmail}</p>
              </div>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4 text-stone-500 shrink-0">
                <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
              </svg>
            </a>
          ) : (
            <div className="flex items-center gap-4 rounded-2xl bg-white/5 border border-white/8 px-5 py-4 opacity-40">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-5 w-5 text-stone-400">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white">Send an Email</p>
                <p className="text-xs text-stone-500 mt-0.5">Email not available</p>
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
