"use client";

import Image from "next/image";
import { useState } from "react";
import { StoreButtons } from "~/components/app-store/StoreButtons";
import { detectPlatform, StoreModal } from "~/components/app-store/StoreModal";
import { storeUrlFor } from "~/components/app-store/store-links";
import { BrandIcon } from "~/components/ui/BrandIcon";
import { Button } from "~/components/ui/Button";
import collage from "../assets/welcome-collage.jpg";
import AuthModal from "./AuthModal";

// TogedaLinks (GeneralData.swift:26-28).
const TERMS_OF_USE =
  "https://docs.google.com/document/d/16SNvY5euyNNG-T2rWSSz2TpNaMl47Cth0OAvQ5pTpb4/edit?usp=sharing";
const PRIVACY_POLICY =
  "https://docs.google.com/document/d/1oRpJoIQubBcoijDzwCbFjZ7miOjf9su_85TAnATsK2I/edit?usp=sharing";

const LEGAL_LINK =
  "font-medium text-fg-soft underline underline-offset-2 hover:text-fg";

type Entry = "welcome" | "login" | "register";

/**
 * `/` for a signed-out visitor (iOS IntroView): the activity collage behind a glass card with the
 * pitch, Login, Register, Continue with Google, the app and the legal line. Phones get the card at
 * the bottom over the collage; from 1024 px the collage and the card sit side by side. Signing in
 * refreshes the page into Home.
 */
export function WelcomePage() {
  const [entry, setEntry] = useState<Entry | null>(null);
  const [showStores, setShowStores] = useState(false);

  function getTheApp() {
    const url = storeUrlFor(detectPlatform());
    if (url) window.location.assign(url);
    else setShowStores(true);
  }

  return (
    <div className="bg-canvas text-fg relative min-h-dvh overflow-hidden lg:grid lg:grid-cols-2">
      {/* The collage, tilted as on iOS (−20°, scaled, shifted up and right). */}
      <div
        aria-hidden
        className="absolute inset-0 overflow-hidden lg:relative lg:inset-auto lg:h-dvh"
      >
        <div className="absolute inset-0 translate-x-[12%] -translate-y-[10%] scale-135 -rotate-20 lg:translate-x-0 lg:translate-y-0 lg:scale-160">
          <Image
            src={collage}
            alt=""
            fill
            priority
            placeholder="blur"
            sizes="(min-width: 1024px) 70vw, 140vw"
            className="object-cover"
          />
        </div>
        <div className="from-canvas via-canvas/40 absolute inset-0 bg-linear-to-t to-transparent lg:bg-linear-to-l lg:via-transparent" />
      </div>

      <main className="relative flex min-h-dvh flex-col justify-end lg:items-center lg:justify-center lg:px-10">
        <div className="border-hairline bg-canvas/75 rounded-t-3xl border-t px-6 pt-8 pb-[max(2rem,env(safe-area-inset-bottom))] backdrop-blur-xl lg:w-full lg:max-w-md lg:rounded-none lg:border-none lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
          {/* Full-width card on phones and tablets; its content never wider than a phone column. */}
          <div className="mx-auto w-full max-w-md">
            <Image
              src="/togeda-wordmark.png"
              alt="Togeda"
              width={107}
              height={40}
              className="mx-auto mb-10 hidden lg:block"
            />
            <h1 className="text-fg text-center text-[22px] leading-snug font-bold lg:text-3xl">
              Connect, explore, and share adventures with new friends on Togeda.
            </h1>

            <div className="mt-8 flex flex-col gap-4">
              {/* The transparent border matches Register's, so both are the same height (iOS: 60 pt each). */}
              <Button
                size="lg"
                fullWidth
                onClick={() => setEntry("login")}
                className="border border-transparent"
              >
                Login
              </Button>
              <Button
                size="lg"
                variant="tinted"
                tone="stone"
                fullWidth
                onClick={() => setEntry("register")}
              >
                Register
              </Button>
            </div>

            <p className="text-fg-muted mt-6 text-center text-xs font-semibold">
              Continue with
            </p>
            <div className="mt-3 flex justify-center">
              {/* Apple comes with 1.2. Google opens the sign-in window's first step until 1.1's pages. */}
              <button
                type="button"
                aria-label="Continue with Google"
                onClick={() => setEntry("welcome")}
                className="bg-primary hover:bg-primary-hover focus-visible:ring-focus flex h-14 w-14 items-center justify-center rounded-xl transition-all focus-visible:ring-2 focus-visible:outline-none active:scale-[0.98]"
              >
                <BrandIcon name="google" className="h-6 w-6" />
              </button>
            </div>

            <div className="mt-8">
              <div className="lg:hidden">
                <Button variant="secondary" fullWidth onClick={getTheApp}>
                  Get the app
                </Button>
              </div>
              <section
                aria-labelledby="welcome-get-the-app"
                className="hidden lg:block"
              >
                <h2
                  id="welcome-get-the-app"
                  className="text-fg-muted mb-3 text-center text-xs font-semibold tracking-widest uppercase"
                >
                  Get the app
                </h2>
                <StoreButtons />
              </section>
            </div>

            <p className="text-fg-muted mt-6 text-center text-xs leading-relaxed">
              By signing up you agree to Togeda&apos;s{" "}
              <a
                href={TERMS_OF_USE}
                target="_blank"
                rel="noopener noreferrer"
                className={LEGAL_LINK}
              >
                Terms of Use
              </a>{" "}
              and{" "}
              <a
                href={PRIVACY_POLICY}
                target="_blank"
                rel="noopener noreferrer"
                className={LEGAL_LINK}
              >
                Privacy Policy
              </a>
              .
            </p>
          </div>
        </div>
      </main>

      {entry && (
        <AuthModal initialScreen={entry} onClose={() => setEntry(null)} />
      )}
      {showStores && (
        <StoreModal
          type="event"
          variant="explore"
          onClose={() => setShowStores(false)}
        />
      )}
    </div>
  );
}
