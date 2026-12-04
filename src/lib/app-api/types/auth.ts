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
  registerSchema,
  resendSchema,
  verifySchema,
} from "../schemas/auth";

export type ProfileRequest = z.input<typeof profileSchema>;

export type LoginRequest = z.input<typeof loginSchema>;

export type RegisterRequest = z.input<typeof registerSchema>;

export type VerifyRequest = z.input<typeof verifySchema>;

export type ResendRequest = z.input<typeof resendSchema>;

/**
 * Who is signed in, as the browser knows it. `id` is the Cognito username claim, the id the backend
 * keys users on. The tokens themselves stay in httpOnly cookies.
 */
export type SessionUser = { id: string };

/** Login and Google sign-in: the session cookies are set; the body only says who signed in. */
export type SignInResponse = { success: true; user: SessionUser };

export type MeResponse = UserInfo;

/** /api/users/me answers 404 with this when the person has no profile yet. */
export type MeNotFoundResponse = ErrorResponse & { needsProfile: true };

/** user is null when the password wasn't sent: the account is confirmed and the person signs in. */
export type VerifyResponse = { success: true; user: SessionUser | null };
