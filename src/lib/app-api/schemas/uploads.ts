// What the photo upload route accepts: the form fields, checked before anything reaches S3.
import { z } from "zod";

/** The buckets the browser may upload to. */
export const UPLOAD_BUCKETS = ["togeda-profile-photos"] as const;

export const uploadFormSchema = z.object({
  file: z.instanceof(Blob, { message: "Missing file" }),
  bucketName: z.enum(UPLOAD_BUCKETS, { message: "Invalid bucket" }),
  keyName: z
    .string({ message: "Missing key name" })
    .regex(/^[a-zA-Z0-9\-_/.]+$/, "Invalid key name")
    .refine((key) => !key.includes(".."), "Invalid key name"),
});
