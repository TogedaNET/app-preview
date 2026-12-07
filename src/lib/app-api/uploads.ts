// Photo uploads. One function per route; safe for client components.
import { call } from "./core";
import type { UploadResponse } from "./types/uploads";

export const uploadsApi = {
  /** `form` holds `file` and `bucketName`; the route makes the object key itself. */
  uploadPhoto: (form: FormData, signal?: AbortSignal) =>
    call<UploadResponse>("/api/uploads/presign", {
      method: "POST",
      body: form,
      signal,
    }),
};
