// Our own /api routes, the signed-in person's own data (ticket 1.10: settings).
// Each route answers with NextResponse.json<T>() and ../users.ts returns the same T.
// Types only: safe for client components.
import type { z } from "zod";
import type { MiniUser, Post } from "~/lib/api/types";
import type { changePasswordSchema, deleteAccountSchema, privacySchema } from "../schemas/users";

export type ChangePasswordRequest = z.input<typeof changePasswordSchema>;
export type PrivacyRequest = z.input<typeof privacySchema>;
export type DeleteAccountRequest = z.input<typeof deleteAccountSchema>;

/** One page of a paged list, in `usePagedList`'s shape. */
export type PageResponse<T> = { items: T[]; lastPage: boolean };

/**
 * A blocked person, cut to what the row draws. The spec's `profilePhotos` is a required array that
 * may still be empty, so the photo is optional here and `Avatar` falls back to initials; iOS reads
 * `profilePhotos[0]` and would trap (`BlockedUsersView.swift:37`).
 */
export type BlockedUser = Pick<MiniUser, "id" | "firstName" | "lastName"> & { photo?: string };

export type BlockedUsersResponse = PageResponse<BlockedUser>;

/**
 * A saved event, cut to what the tile draws (iOS `EventComponent`). `ownedByMe` is resolved on the
 * server, so the browser never needs anyone's id to decide the "Hosted" badge.
 */
export type SavedEvent = Pick<Post, "id" | "title" | "status" | "participantsCount"> & {
  photo?: string;
  ownerName: string;
  ownedByMe: boolean;
  fromDate?: string;
  maximumPeople?: number;
  place: string;
};

export type SavedEventsResponse = PageResponse<SavedEvent>;
