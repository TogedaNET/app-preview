// Links inside what somebody is writing: which of them lead off Togeda (ticket 5.3). The rules stay
// on the server, so the browser sends the links it found and reads the verdicts back.
// Safe for client components.
import { call, postJson } from "./core";
import type { OffPlatformCheckResponse } from "./types/links";

export const linksApi = {
  /**
   * The verdict for each link, in the order given. `signal` lets React Query abort the question a
   * newer one replaced. Only the links travel — never the text around them.
   */
  checkOffPlatform: (body: { links: string[] }, signal?: AbortSignal) =>
    call<OffPlatformCheckResponse>("/api/links/off-platform", { ...postJson(body), signal }),
};
