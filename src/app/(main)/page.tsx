import { WelcomePage } from "~/features/auth/components/WelcomePage";
import { Home } from "~/features/feed/components/Home";
import { getProfileCity } from "~/features/feed/server/profile-city";
import { getSession } from "~/lib/auth/session";

/** `/`: the three feeds for a signed-in person, the welcome page for everyone else. */
export default async function HomePage() {
  const session = await getSession();
  if (!session) return <WelcomePage />;

  // Only where the feeds start: the city the person picked themselves wins, and it is the browser
  // that knows it (ticket 2.2). A profile that cannot be read no longer keeps them off the page.
  const profileCity = await getProfileCity();
  return (
    <Home
      profileCity={typeof profileCity === "string" ? null : profileCity}
      profileFailed={profileCity === "unavailable"}
      viewerId={session.user.username}
    />
  );
}
