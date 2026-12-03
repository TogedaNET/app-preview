import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { badRequest, validate } from "~/lib/http/route-helpers";
import { uploadFormSchema } from "~/lib/app-api/schemas/uploads";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import type { UploadResponse } from "~/lib/app-api/types/uploads";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
// JPEG: FF D8 FF, PNG: 89 50 4E 47
const MAGIC_BYTES: Array<{ type: string; bytes: number[] }> = [
  { type: "image/jpeg", bytes: [0xff, 0xd8, 0xff] },
  { type: "image/png", bytes: [0x89, 0x50, 0x4e, 0x47] },
];

// Accepts the image blob from the client, gets a presigned URL server-side,
// uploads to S3 server-side (avoids CORS), and returns the final S3 URL.
export const POST = defineRoute({
  // Onboarding uploads up to 6 photos in a row.
  rateLimit: { key: "uploads:presign", perMinute: 20 },
  auth: "user",
  async handler({ api, req }) {
    // Form data, not JSON, so it is checked here rather than by defineRoute's `body`.
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return badRequest("Missing file, bucketName or keyName");
    }
    const fields = validate(uploadFormSchema, Object.fromEntries(form));
    if (fields.error) return fields.error;
    const { file, bucketName, keyName } = fields.data;

    if (file.size > MAX_FILE_SIZE) return badRequest("File too large (max 10 MB)");
    if (!ALLOWED_TYPES.has(file.type)) return badRequest("Invalid file type");

    // Verify magic bytes match claimed content type
    const header = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    if (!MAGIC_BYTES.some((m) => m.bytes.every((b, i) => header[i] === b))) {
      return badRequest("File content does not match type");
    }

    // Append .jpeg if not already present (matches iOS behaviour)
    const finalKeyName = keyName.endsWith(".jpeg") ? keyName : `${keyName}.jpeg`;

    // Step 1: get presigned PUT URL from backend
    const presign = await api.users.generatePresignedPutUrl({ bucketName, keyName: finalKeyName });

    // Validate the presigned URL points to the expected S3 bucket
    if (!presign.url.startsWith(`https://${bucketName}.s3.`)) {
      return NextResponse.json<ErrorResponse>({ error: "Invalid presigned URL from backend" }, { status: 502 });
    }

    // Step 2: upload to S3 server-side (no CORS). S3, not the Togeda backend, so a plain fetch.
    const uploadRes = await fetch(presign.url, {
      method: "PUT",
      headers: { "Content-Type": "image/jpeg" },
      body: await file.arrayBuffer(),
    });
    if (!uploadRes.ok) {
      return NextResponse.json<ErrorResponse>({ error: "S3 upload failed" }, { status: uploadRes.status });
    }

    const s3Url = `https://${bucketName}.s3.eu-central-1.amazonaws.com/${finalKeyName}`;
    return NextResponse.json<UploadResponse>({ url: s3Url });
  },
  errors: { fallback: "Upload failed", forwardMessage: false },
});
