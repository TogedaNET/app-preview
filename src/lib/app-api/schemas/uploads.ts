// What the photo upload route accepts: the form fields, checked before anything reaches S3.
// The buckets, file types and size limit live in `~/lib/media/photos`, which the browser shares.
import { z } from "zod";
import { PHOTO_BUCKET_NAMES } from "~/lib/media/photos";

export const uploadFormSchema = z.object({
  file: z.instanceof(Blob, { message: "Missing file" }),
  bucketName: z.enum(PHOTO_BUCKET_NAMES, { message: "Invalid bucket" }),
  // No `keyName`: the route makes the key itself (ticket 1.3), so a caller cannot pick where in
  // the bucket an object lands or overwrite one whose name it guessed.
});
