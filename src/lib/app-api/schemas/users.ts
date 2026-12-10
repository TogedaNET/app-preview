// What the /api/users/me list routes accept. The person comes from the session, never from a query
// value, so these schemas only bound the paging.
import { z } from "zod";

/** iOS's profile page size (ProfileViewModel.swift:226, 287); also `usePagedList`'s default. */
export const PROFILE_PAGE_SIZE = 15;

export const pagedQuerySchema = z.object({
  pageNumber: z.coerce.number().int().min(0).max(1000).default(0),
  pageSize: z.coerce.number().int().min(1).max(50).default(PROFILE_PAGE_SIZE),
});
