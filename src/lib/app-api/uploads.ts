// Photo uploads. One function per route; safe for client components.
import { call, bearer } from "./core";
import type { UploadResponse } from "./types/uploads";

export const uploadsApi = {
  /** `form` holds file, bucketName and keyName. */
  uploadPhoto: (token: string | null, form: FormData) =>
    call<UploadResponse>("/api/upload/presign", {
      method: "POST",
      headers: token ? bearer(token) : {},
      body: form,
    }),
};
