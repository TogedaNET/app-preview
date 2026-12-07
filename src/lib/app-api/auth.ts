// Signing in and out, and the signed-in person's profile. One function per route; safe for client components.
// The sign-in routes set the session cookies themselves and answer only who signed in.
import { call, postJson } from "./core";
import type {
  AuthErrorResponse,
  LoginRequest,
  MeNotFoundResponse,
  MeResponse,
  PasswordCheckRequest,
  PasswordCheckResponse,
  PasswordResetRequest,
  ProfileRequest,
  RegisterRequest,
  ResendRequest,
  SignInResponse,
  VerifyRequest,
  VerifyResponse,
} from "./types/auth";
import type { ErrorResponse, SuccessResponse } from "./types/common";

export const authApi = {
  /** 404 with `needsProfile` when the person has no profile yet. */
  getMe: (signal?: AbortSignal) => call<MeResponse, MeNotFoundResponse | ErrorResponse>("/api/users/me", { signal }),

  /** A profile that already exists counts as saved. */
  saveProfile: (body: ProfileRequest) =>
    call<SuccessResponse>("/api/users/me/profile", postJson(body)),

  googleSignIn: (code: string) =>
    call<SignInResponse>("/api/auth/google", postJson({ code })),

  // The four below refuse with AuthErrorResponse: branch on `code`, and follow `next` when it is set.
  login: (body: LoginRequest) =>
    call<SignInResponse, AuthErrorResponse>("/api/auth/login", postJson(body)),

  register: (body: RegisterRequest) =>
    call<SuccessResponse, AuthErrorResponse>("/api/auth/register", postJson(body)),

  verify: (body: VerifyRequest) =>
    call<VerifyResponse, AuthErrorResponse>("/api/auth/verify", postJson(body)),

  resendCode: (body: ResendRequest) =>
    call<SuccessResponse, AuthErrorResponse>("/api/auth/resend", postJson(body)),

  /**
   * Step 1 of a forgotten password: checks the account exists and is not a Google or Apple one, then
   * has a code emailed. One route, so the three steps cannot be driven apart (SPEC §12).
   */
  checkPassword: (body: PasswordCheckRequest) =>
    call<PasswordCheckResponse, AuthErrorResponse>("/api/auth/password/check", postJson(body)),

  /** Step 2: the code plus the new password. */
  resetPassword: (body: PasswordResetRequest) =>
    call<SuccessResponse, AuthErrorResponse>("/api/auth/password/reset", postJson(body)),

  /** Revokes the refresh token and deletes the session cookies. keepalive: it still goes out if the page is leaving. */
  logout: () => call<SuccessResponse>("/api/auth/logout", { method: "POST", keepalive: true }),
};
