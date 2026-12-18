import "server-only";
import { notFound } from "next/navigation";
import type { TogedaApi } from "~/lib/api";
import { TogedaApiError } from "~/lib/api/errors";
import type { RowViewer } from "../logic/participant-row";

/**
 * What the three people screens and their routes need to know about one event: the viewer's role
 * (which decides whose tickets may leave the server) and the handful of event facts that decide
 * which actions exist. iOS has the whole `PostResponseDto` in hand from the page it was pushed
 * from; a web route starts with nothing, so it reads the event first.
 */
export type PeopleContext = {
  eventId: string;
  title: string;
  status: "NOT_STARTED" | "HAS_STARTED" | "HAS_ENDED";
  /** `payment > 0`: paid events refund, free ones remove (`UsersListView.swift:647, 665`). */
  paid: boolean;
  askToJoin: boolean;
  /** A new participant starts as NOT_SHOWN on a check-in event (`EventViewModel.swift:302`). */
  needsLocationalConfirmation: boolean;
  /** `currentUserStatus === "PARTICIPATING"`: the gate on every row action (rule 10). */
  isParticipating: boolean;
  viewer: RowViewer;
};

/** A bad or unknown id: the backend answers 404, 400 or a "could not find post" message. */
function isMissingPost(err: unknown): boolean {
  if (!(err instanceof TogedaApiError)) return false;
  if (err.status === 404 || err.status === 400) return true;
  return [err.backendMessage, err.debugMessage].some((m) => m && /could not find post/i.test(m));
}

/**
 * The context, read as the signed-in viewer. `api` acts as them; `viewerId` is their own id as the
 * backend keys people — `user.username`, the claim `MiniUser.id` and `owner.id` carry, not `sub`
 * (`lib/auth/verify-jwt.ts`), because every comparison here is against a row's id.
 */
export async function readPeopleContext(api: TogedaApi, viewerId: string, eventId: string): Promise<PeopleContext> {
  const post = await api.posts.getPostById(eventId);
  return {
    eventId: post.id,
    title: post.title,
    status: post.status,
    paid: post.payment > 0,
    askToJoin: post.askToJoin,
    needsLocationalConfirmation: post.needsLocationalConfirmation,
    isParticipating: post.currentUserStatus === "PARTICIPATING",
    viewer: { id: viewerId, role: post.currentUserRole ?? "NORMAL" },
  };
}

/** The same read for a page: a missing event is this segment's not-found. */
export async function getPeopleContext(api: TogedaApi, viewerId: string, eventId: string): Promise<PeopleContext> {
  try {
    return await readPeopleContext(api, viewerId, eventId);
  } catch (err) {
    if (isMissingPost(err)) notFound();
    throw err;
  }
}

/**
 * Whether the no-shows have already been applied. The only place the backend reports it is the
 * participants list (`PostParticipantsListResponseDto.noShowsApplied`, read from page 0 in
 * `EventViewModel.swift:174`), so one row is enough. It defaults to `true`, as iOS does
 * (`EventViewModel.swift:38`): the button stays disabled until an answer proves otherwise.
 */
export async function readNoShowsApplied(api: TogedaApi, eventId: string): Promise<boolean> {
  return await api.posts
    .getPostParticipants(eventId, { pageNumber: 0, pageSize: 1 })
    .then((answer) => answer.noShowsApplied)
    .catch(() => true);
}
