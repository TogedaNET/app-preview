// The blocked person's two calls (ticket 1.6). Safe for client components.
// Neither takes a case id: it is in an httpOnly cookie the server wrote, so the browser can't name
// which case it wants to read or appeal. Neither needs a session — being signed out is the point.
import { call, postJson } from "./core";
import type { AppealInput } from "./schemas/blocked";
import type { AppealResponse, BlockCaseResponse } from "./types/blocked";

export const blockedApi = {
  /** The live case. 404 when no case is stored. */
  getCase: (signal?: AbortSignal) => call<BlockCaseResponse>("/api/blocked/case", { signal }),

  /** Sends the appeal, replacing any previous one on the same case. */
  appeal: (body: AppealInput) => call<AppealResponse>("/api/blocked/appeal", postJson(body)),
};
