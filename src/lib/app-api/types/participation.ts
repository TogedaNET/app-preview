// Our own /api routes, joining, leaving and cancelling a request (events and clubs): the types both sides check against.
// Each route answers with NextResponse.json<T>() and ../participation.ts returns the same T.
// Types only: safe for client components.
import type { z } from "zod";
import type {
  cancelJoinSchema,
  joinSchema,
  leaveSchema,
} from "../schemas/participation";

export type JoinRequest = z.input<typeof joinSchema>;

export type LeaveRequest = z.input<typeof leaveSchema>;

export type CancelJoinRequest = z.input<typeof cancelJoinSchema>;
