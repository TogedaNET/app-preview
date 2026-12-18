import { EmptyState } from "~/components/ui/EmptyState";
import Link from "next/link";
import { buttonClasses } from "~/components/ui/Button";
import { HomeTopBar } from "~/components/layout/HomeTopBar";
import { PageContainer } from "~/components/layout/PageContainer";
import { WelcomePage } from "~/features/auth/components/WelcomePage";
import { Home } from "~/features/feed/components/Home";
import { getFeedCentre } from "~/features/feed/server/feed-centre";
import { getSession } from "~/lib/auth/session";

/** `/`: the three feeds for a signed-in person, the welcome page for everyone else. */
export default async function HomePage() {
  const session = await getSession();
  if (!session) return <WelcomePage />;

  const centre = await getFeedCentre();
  if (typeof centre === "string") {
    return (
      <>
        <HomeTopBar />
        <PageContainer>
          {centre === "no-city" ? (
            <EmptyState
              emoji="😎"
              title="We don't know where to look"
              message="Add your city to your profile and your feed will fill up with what's happening nearby."
              action={
                <Link href="/profile/edit" className={buttonClasses()}>
                  Edit profile
                </Link>
              }
            />
          ) : (
            <EmptyState
              emoji="👀"
              title="Couldn't load your feed"
              message="Oops! There seems to be a problem with your internet connection, and the content couldn’t load. Please check your connection and click 'Refresh' to try again."
            />
          )}
        </PageContainer>
      </>
    );
  }

  return <Home centre={centre} viewerId={session.user.username} />;
}
