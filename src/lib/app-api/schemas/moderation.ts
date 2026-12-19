// What the ban routes accept. The event or club is the path segment (eventIdParams / clubIdParams),
// and so is the person being unbanned — never a body field (web-rules rule 3).
// Pure zod: safe anywhere.
import { z } from "zod";

/** iOS's page size for a banned list (`BannedUsersViewModel.swift:40`), not the 15 of the people screens. */
export const BANS_PAGE_SIZE = 20;

/** A banned list's paging, as `usePagedList` sends it. */
export const bansPageSchema = z.object({
  page: z.coerce.number().int().min(0).max(10_000),
  size: z.coerce.number().int().min(1).max(50),
});
