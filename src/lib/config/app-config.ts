import "server-only";
import { z } from "zod";
import { publicApi } from "~/lib/api";
import type { ClientConfig, OffPlatformLinks } from "~/lib/api/types";
import { BUNDLED_OFF_PLATFORM_LINKS } from "./off-platform-links";

/** What /app/config last said, with iOS's fallbacks for what it hasn't said yet. */
export type AppConfig = {
  offPlatformLinks: OffPlatformLinks;
  deviceBlockingEnabled: boolean;
};

/** iOS skips a refresh within 5 minutes of the last successful one (AuthService.refreshConfig). */
const FRESH_MS = 5 * 60_000;
/**
 * Web only. iOS retries a failed call at the next launch or foreground, which is rare; the web
 * reads on page loads, so without a pause an outage would add a failing call to every page.
 */
const RETRY_AFTER_FAILURE_MS = 60_000;

/**
 * The answer is checked before use, as iOS's generated decoder refuses the whole answer when a
 * field is missing or a category is unknown. Unknown extra fields are dropped, as in Swift.
 */
const clientConfigSchema = z.object({
  deviceBlocking: z.object({ enabled: z.boolean().optional() }),
  offPlatformLinks: z
    .object({
      version: z.number().int(),
      rules: z.array(
        z.object({
          host: z.string(),
          category: z.enum(["CHAT", "TICKETING", "HIDDEN"]),
          pathPrefixes: z.array(z.string()),
        }),
      ),
      schemes: z.array(z.string()),
    })
    .optional(),
}) satisfies z.ZodType<ClientConfig, z.ZodTypeDef, unknown>;

/**
 * The /app/config rules from iOS (AuthService.refreshConfig, OffPlatformLinkStore,
 * DeviceCheckManager.isEnabled), kept in this server's memory:
 * - one call at a time: a read while a call runs waits for that call;
 * - no call within 5 minutes of the last success, nor within 1 minute of a failure;
 * - a failure keeps the last values, and so does a field the answer leaves out;
 * - before any answer, the bundled list and device blocking on.
 */
export function createAppConfigStore(
  load: () => Promise<unknown>,
  now: () => number = Date.now,
) {
  let current: AppConfig = {
    offPlatformLinks: BUNDLED_OFF_PLATFORM_LINKS,
    deviceBlockingEnabled: true,
  };
  let lastSuccess: number | undefined;
  let lastFailure: number | undefined;
  let running: Promise<AppConfig> | undefined;

  async function refresh(): Promise<AppConfig> {
    try {
      const answer = clientConfigSchema.parse(await load());
      current = {
        // The backend's list wins whatever its version, as on iOS (decided 2026-12-03).
        offPlatformLinks: answer.offPlatformLinks ?? current.offPlatformLinks,
        deviceBlockingEnabled:
          answer.deviceBlocking.enabled ?? current.deviceBlockingEnabled,
      };
      lastSuccess = now();
    } catch (error) {
      lastFailure = now();
      console.warn(`App config kept its last values: ${failureReason(error)}`);
    }
    return current;
  }

  return {
    /** Never throws. */
    get(): Promise<AppConfig> {
      if (running) return running;
      const time = now();
      const fresh = lastSuccess !== undefined && time - lastSuccess < FRESH_MS;
      const pausing =
        lastFailure !== undefined && time - lastFailure < RETRY_AFTER_FAILURE_MS;
      if (fresh || pausing) return Promise.resolve(current);
      running = refresh().finally(() => {
        running = undefined;
      });
      return running;
    },
  };
}

/** Names the failure without logging the answer itself. */
function failureReason(error: unknown): string {
  if (error instanceof z.ZodError) {
    const path = error.issues[0]?.path.join(".");
    if (!path) return "the answer doesn't match the spec at the top level";
    return `the answer doesn't match the spec at ${path}`;
  }
  return error instanceof Error ? `${error.name}: ${error.message}` : "unknown error";
}

const store = createAppConfigStore(() =>
  // B4: the backend accepts only IOS and ANDROID (WEB answers 400), so the web reads the iOS
  // values, including iOS's device-blocking switch, until it has a platform of its own.
  publicApi().main.config({ platform: "IOS" }),
);

/**
 * The off-platform link list and the device-blocking switch from /app/config, cached 5 minutes
 * on this server. Never throws: without an answer it gives the bundled list and blocking on.
 */
export const getAppConfig = (): Promise<AppConfig> => store.get();
