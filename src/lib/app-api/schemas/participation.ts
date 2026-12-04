// Joining, leaving and cancelling a request, for events and clubs alike.
import { z } from "zod";

export const joinSchema = z.object({
  type: z.enum(["event", "club"]),
  id: z.string().min(1).max(100),
});

export const leaveSchema = z.object({
  type: z.enum(["event", "club"]),
  id: z.string().min(1),
});

export const cancelJoinSchema = z.object({
  type: z.enum(["event", "club"]).optional(),
  id: z.string().min(1),
});
