"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { StoreButtons } from "~/components/app-store/StoreButtons";
import { detectPlatform, StoreModal } from "~/components/app-store/StoreModal";
import { storeUrlFor } from "~/components/app-store/store-links";
import { Banner } from "~/components/ui/Banner";
import { Button, buttonClasses } from "~/components/ui/Button";
import { PRIVACY_POLICY, TERMS_OF_USE } from "~/lib/links/legal";
import { useGoogleSignIn } from "../hooks/useGoogleSignIn";
import collage from "../assets/welcome-collage.jpg";
import { GoogleButton } from "./GoogleButton";

const LEGAL_LINK =
  "font-medium text-fg-soft underline underline-offset-2 hover:text-fg";

/**
 * `/` for a signed-out visitor (iOS IntroView): the activity collage behind a glass card with the
 * pitch, Login, Register, Continue with Google, the app and the legal line. Phones get the card at
 * the bottom over the collage; from 1024 px the collage and the card sit side by side. Signing in
 * refreshes the page into Home.
 */
export function WelcomePage() {
  const router = useRouter();
  const [showStores, setShowStores] = useState(false);
  // Signing in with Google here has no page to come back to: `/` becomes Home for them.
  const google = useGoogleSignIn(() => router.replace("/"));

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
              {/* Links, not buttons: both are real pages now. The transparent border matches
                  Register's, so the two are the same height (iOS: 60 pt each). */}
              <Link
                href="/login"
                className={`${buttonClasses({ size: "lg", fullWidth: true })} border border-transparent`}
              >
                Login
              </Link>
              <Link
                href="/register"
                className={buttonClasses({ size: "lg", variant: "tinted", fullWidth: true })}
              >
                Register
              </Link>
            </div>

            {/* Apple comes with 1.2. */}
            <div className="mt-6">
              <GoogleButton onClick={google.start} busy={google.busy} />
            </div>
            {google.error && (
              <div className="mt-3">
                <Banner tone="error">{google.error}</Banner>
              </div>
            )}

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
