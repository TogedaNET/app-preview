// What the media photo route accepts. The URL allow-list is the route's only defence, because the
// route fetches whatever it is given: see `isPhotoUrl` in `~/lib/media/photos`.
import { z } from "zod";
import { isPhotoUrl } from "~/lib/media/photos";

export const mediaPhotoQuery = z.object({
  url: z.string({ message: "Missing url" }).max(2048).refine(isPhotoUrl, "Invalid url"),
  /** `?download=1` saves the photo as a file instead of answering the bytes plain. */
  download: z
    .literal("1")
    .optional()
    .transform((value) => value === "1"),
});
