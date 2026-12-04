// Photo uploads. One function per route; safe for client components.
import { call } from "./core";
import type { UploadResponse } from "./types/uploads";

export const uploadsApi = {
  /** `form` holds file, bucketName and keyName. */
  uploadPhoto: (form: FormData) =>
    call<UploadResponse>("/api/uploads/presign", {
      method: "POST",
      body: form,
    }),
};
