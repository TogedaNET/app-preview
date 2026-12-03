import "~/styles/globals.css";

import { Suspense } from "react";
import { type Metadata } from "next";
import { Geist } from "next/font/google";
import { getSession, toSessionUser } from "~/lib/auth/session";
import { SessionProvider } from "~/lib/session/SessionProvider";
import { QueryProvider } from "~/lib/query/QueryProvider";
import GoogleProvider from "~/features/auth/components/GoogleProvider";
import UserBadge from "~/features/auth/components/UserBadge";

export const metadata: Metadata = {
  title: "Togeda App Preview",
  icons: [{ rel: "icon", url: "/favicon.ico" }],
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
              <Suspense fallback={null}>
                <UserBadge />
              </Suspense>
              {children}
            </QueryProvider>
          </SessionProvider>
        </GoogleProvider>
      </body>
    </html>
  );
}
