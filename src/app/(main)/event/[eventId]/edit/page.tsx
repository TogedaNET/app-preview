import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { requireSession } from "~/lib/auth/session";
import { eventPath } from "~/lib/links/urls";

/** Editing an event (ticket 5.7 builds it); the owner's pencil in the event's top bar leads here. */
export default async function Page({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  await requireSession(`${eventPath(eventId)}/edit`);
  return (
    <>
      <TopBar title="Edit Event" back={eventPath(eventId)} />
      <PageContainer>
        <AppOnlyState title="Editing events is coming to the web" />
      </PageContainer>
    </>
  );
}
