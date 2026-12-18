import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  server: {
    BACKEND_URL: z.string().url(),
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    COGNITO_CLIENT_ID: z.string().min(1),
    COGNITO_CLIENT_SECRET: z.string().min(1),
    COGNITO_USER_POOL_ID: z.string().min(1),
    COGNITO_SERVICE_USERNAME: z.string().min(1),
    COGNITO_SERVICE_PASSWORD: z.string().min(1),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
    // The city and place lookups (/api/places/*). Optional, so a build without it still runs:
    // the routes answer 503 instead. Server-side only, so the key never reaches a browser.
    GOOGLE_MAPS_SERVER_KEY: z.string().min(1).optional(),
    // The middleware refreshes an access token that expires within this many seconds (default 120).
    // Only QA sets it: at least the pool's access-token lifetime (24 h on the dev pool, 2026-12-03)
    // makes every request refresh.
    SESSION_REFRESH_WINDOW_SECONDS: z.coerce.number().int().min(0).max(86_400).optional(),
  },

  client: {
    NEXT_PUBLIC_GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: z.string().min(1).optional(),
    // The Map tab's style and its HTML pins (ticket 2.7). A free, one-time id from the Google Cloud
    // console, where the map's dark colours are set. Optional: without it the map still draws, with
    // Google's default styling and default pins. Public by design — Google's docs show it in the
    // page's own script URL.
    NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID: z.string().min(1).optional(),
  },

  runtimeEnv: {
    BACKEND_URL: process.env.BACKEND_URL,
    NODE_ENV: process.env.NODE_ENV,
    COGNITO_CLIENT_ID: process.env.COGNITO_CLIENT_ID,
    COGNITO_CLIENT_SECRET: process.env.COGNITO_CLIENT_SECRET,
    COGNITO_USER_POOL_ID: process.env.COGNITO_USER_POOL_ID,
    COGNITO_SERVICE_USERNAME: process.env.COGNITO_SERVICE_USERNAME,
    COGNITO_SERVICE_PASSWORD: process.env.COGNITO_SERVICE_PASSWORD,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    GOOGLE_MAPS_SERVER_KEY: process.env.GOOGLE_MAPS_SERVER_KEY,
    SESSION_REFRESH_WINDOW_SECONDS: process.env.SESSION_REFRESH_WINDOW_SECONDS,
    NEXT_PUBLIC_GOOGLE_CLIENT_ID: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
    NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY,
    NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID: process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID,
  },

  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
  emptyStringAsUndefined: true,
});
