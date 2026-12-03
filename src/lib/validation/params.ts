// Query and path parameters every route validates the same way. Pure zod: safe anywhere.
import { z } from "zod";

export const postIdParamSchema = z.object({
  postId: z.string().min(1).max(100),
});

export const clubIdParamSchema = z.object({
  clubId: z.string().min(1).max(100),
});

export const clubTierParamSchema = z.object({
  clubId: z.string().min(1).max(100),
  tierId: z.string().min(1).max(100),
});
