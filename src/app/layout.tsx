import "~/styles/globals.css";

import { type Metadata, type Viewport } from "next";
import { Geist } from "next/font/google";
import { getSession, toSessionUser } from "~/lib/auth/session";
import { SessionProvider } from "~/lib/session/SessionProvider";
import { QueryProvider } from "~/lib/query/QueryProvider";
import { NavigationTracker } from "~/components/layout/BackButton";
import { OfflineGate } from "~/components/states/OfflineGate";
import { BlockGate } from "~/features/account-block/components/BlockGate";
import { AccountChecks } from "~/features/auth/components/AccountChecks";
import GoogleProvider from "~/features/auth/components/GoogleProvider";

// The icons are the files next to this one (icon.png, apple-icon.png, favicon.ico) and manifest.ts.
// Event and club pages set their own title, description and preview (lib/links/metadata.ts).
export const metadata: Metadata = {
  title: { default: "Togeda", template: "%s · Togeda" },
  // iOS IntroView's line, as on the welcome page and in the manifest.
  description: "Connect, explore, and share adventures with new friends on Togeda.",
  openGraph: {
    type: "website",
    siteName: "Togeda",
    title: "Togeda",
    description: "Connect, explore, and share adventures with new friends on Togeda.",
  },
  applicationName: "Togeda",
  // Added to the Home Screen it opens full screen, under a black status bar.
  appleWebApp: { capable: true, title: "Togeda", statusBarStyle: "black" },
};

/** `canvas` (stone-950) colours the browser's bars; `cover` lets the shell pad for the notch and home indicator. */
export const viewport: Viewport = {
  themeColor: "#0c0a09",
  colorScheme: "dark",
  viewportFit: "cover",
};

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
});

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Who is signed in, from the session cookie (the middleware refreshed it if it was expiring).
  const session = await getSession();
  return (
    <html lang="en" className={`${geist.variable}`}>
      <body suppressHydrationWarning>
        <GoogleProvider>
          <SessionProvider initialUser={session ? toSessionUser(session.user) : null}>
            <QueryProvider>
              <NavigationTracker />
              <AccountChecks />
              <BlockGate />
              <OfflineGate>{children}</OfflineGate>
            </QueryProvider>
          </SessionProvider>
        </GoogleProvider>
      </body>
    </html>
  );
}
