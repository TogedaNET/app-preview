// What the /api/links route accepts (ticket 5.3). The body is the only input.
import { z } from "zod";

/** At most this many links in one question — a description can hold more, but the note lists each
 * domain once, so the rest would change nothing a person sees. */
export const MAX_CHECKED_LINKS = 50;

/**
 * The link candidates a description holds, as they are written in it. They are not URLs yet: a
 * scheme-less "t.me/abc" is exactly what the author typed, and normalising it is the route's job.
 */
export const offPlatformCheckSchema = z.object({
  links: z.array(z.string().trim().min(1).max(2048)).max(MAX_CHECKED_LINKS),
});
