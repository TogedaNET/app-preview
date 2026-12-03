// Our own /api routes, auth and the profile: the types both sides check against.
// Each route answers with NextResponse.json<T>() and ../auth.ts returns the same T.
// Types only: safe for client components.
import type { z } from "zod";
import type {
  UserInfo,
} from "~/lib/api/types";
import type { ErrorResponse } from "./common";
import type {
  loginSchema,
  profileSchema,
  refreshSchema,
  registerSchema,
  resendSchema,
  verifySchema,
} from "../schemas/auth";

export type ProfileRequest = z.input<typeof profileSchema>;

export type LoginRequest = z.input<typeof loginSchema>;

export type RegisterRequest = z.input<typeof registerSchema>;

export type VerifyRequest = z.input<typeof verifySchema>;

export type ResendRequest = z.input<typeof resendSchema>;

export type RefreshRequest = z.input<typeof refreshSchema>;

/**
 * Who is signed in, as the browser knows it. `id` is the Cognito username claim, the id the backend
 * keys users on. The tokens themselves stay in httpOnly cookies.
 */
export type SessionUser = { id: string };

/** Login and Google sign-in: the session cookies are set; the body only says who signed in. */
export type SignInResponse = { success: true; user: SessionUser };

export type MeResponse = UserInfo;

/** /api/auth/me answers 404 with this when the person has no profile yet. */
export type MeNotFoundResponse = ErrorResponse & { needsProfile: true };

export type TokenResponse = { token: string };

export type LoginResponse = { success: true; token: string };

/** token is null when the password wasn't available (page refreshed): the person must log in. */
export type VerifyResponse = { success: true; token: string | null };
