import { NextResponse } from "next/server";
import { uploadFormSchema } from "~/lib/app-api/schemas/uploads";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import type { UploadResponse } from "~/lib/app-api/types/uploads";
import { defineRoute } from "~/lib/http/defineRoute";
import { badRequest, validate } from "~/lib/http/route-helpers";
import {
  IMAGE_HEADER_BYTES,
  isBucketUrl,
  MAX_PHOTO_BYTES,
  matchesImageType,
  newPhotoKey,
  photoUrl,
} from "~/lib/media/photos";

// Takes the image blob from the browser, gets a presigned URL from the backend, does the PUT to S3
// itself (so there is no CORS to configure and the signed URL never reaches the browser), and
// answers the final URL. The browser is trusted with the bucket name and nothing else.
export const POST = defineRoute({
  // One picker batch is 6 photos; a batch plus two retry rounds is 18, and a second entity in the
  // same minute has to fit too (ticket 1.3).
  rateLimit: { key: "uploads:presign", perMinute: 30 },
  auth: "user",
  async handler({ api, req }) {
    // Form data, not JSON, so it is checked here rather than by defineRoute's `body`.
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return badRequest("Missing file or bucketName");
    }
    const fields = validate(uploadFormSchema, Object.fromEntries(form));
    if (fields.error) return fields.error;
    const { file, bucketName } = fields.data;

    if (file.size > MAX_PHOTO_BYTES) return badRequest("File too large (max 10 MB)");

    // JPEG only, and the bytes must carry the JPEG signature. Everything the web uploads has been
    // re-encoded on a canvas, so it always is one; accepting PNG or WebP here would store an object
    // that says `.jpeg` and `Content-Type: image/jpeg` while holding something else.
    const header = new Uint8Array(await file.slice(0, IMAGE_HEADER_BYTES).arrayBuffer());
    if (file.type !== "image/jpeg") return badRequest("Invalid file type");
    if (!matchesImageType(header, file.type)) return badRequest("File content does not match type");

    // The key is ours, never the browser's.
    const keyName = newPhotoKey(crypto.randomUUID());

    const presign = await api.users.generatePresignedPutUrl({ bucketName, keyName });

    // The backend's URL must point at the bucket we asked for, host for host.
    if (!isBucketUrl(presign.url, bucketName)) {
      return NextResponse.json<ErrorResponse>({ error: "Invalid presigned URL from backend" }, { status: 502 });
    }

    // S3, not the Togeda backend, so a plain fetch (CLAUDE.md § Backend API rule 2).
    const uploadRes = await fetch(presign.url, {
      method: "PUT",
      headers: { "Content-Type": "image/jpeg" },
      body: await file.arrayBuffer(),
    });
    if (!uploadRes.ok) {
      return NextResponse.json<ErrorResponse>({ error: "S3 upload failed" }, { status: 502 });
    }

    return NextResponse.json<UploadResponse>({ url: photoUrl(bucketName, keyName) });
  },
  errors: { fallback: "Upload failed", forwardMessage: false },
});
