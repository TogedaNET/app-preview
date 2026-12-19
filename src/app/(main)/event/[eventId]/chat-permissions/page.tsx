import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { ChatPermissionsForm } from "~/features/events/components/ChatPermissionsForm";
import { chatPermissionsOf, managesChatPermissions } from "~/features/events/logic/chat-permissions";
import { getEvent } from "~/features/events/server/getEventPage";
import { requireSession } from "~/lib/auth/session";
import { eventPath } from "~/lib/links/urls";
import { id as idSchema } from "~/lib/validation/params";

export const metadata: Metadata = { robots: { index: false, follow: false } };

type Params = Promise<{ eventId: string }>;

/**
 * The event chat's permissions (iOS `EndedEventChatPermissionView`) — the one thing a host can still
 * change once the event is over.
 *
 * The host, a co-host or the owner of an **ended** event that **has a chat room**, and nobody else.
 * A refusal is this segment's not-found, not a "you may not see this": as with the banned list, a
 * page that explained itself would tell a stranger the event has a chat. The current values are read
 * here, so the radios are right at first paint.
 */
export default async function Page({ params }: { params: Params }) {
  const { eventId } = await params;
  if (!idSchema.safeParse(eventId).success) notFound();
  await requireSession(`${eventPath(eventId)}/chat-permissions`);

  const { event, userId } = await getEvent(eventId);
  const manages = managesChatPermissions({
    status: event.status,
    hasChatRoom: event.chatRoomId != null,
    isOwner: userId !== null && event.owner.id === userId,
    role: event.currentUserRole,
  });
  if (!manages) notFound();

  return (
    <>
      <TopBar title="Chat Permissions" back={eventPath(eventId)} />
      <PageContainer className="py-6">
        <ChatPermissionsForm eventId={eventId} saved={chatPermissionsOf(event)} />
      </PageContainer>
    </>
  );
}
